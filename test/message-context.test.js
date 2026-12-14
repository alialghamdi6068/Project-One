import test from "node:test";
import assert from "node:assert/strict";
import { isMessageAddressedToBot, serializeDiscordEmbed, buildDiscordProfileContext, getDiscordEmbedImageUrls } from "../src/message-context.js";

test("recognizes only direct mentions, replies to ASTRO, and the configured AI channel", () => {
  assert.equal(isMessageAddressedToBot({ mentionsBot: true }), true);
  assert.equal(isMessageAddressedToBot({ repliedToBot: true }), true);
  assert.equal(isMessageAddressedToBot({ inAiChannel: true }), true);
  assert.equal(isMessageAddressedToBot({ repliedToBot: false, mentionsBot: false, inAiChannel: false }), false);
});

test("serializes embed titles, descriptions, fields, footer and author as readable context", () => {
  const text = serializeDiscordEmbed({
    title: "Rules",
    description: "Be kind",
    author: { name: "Moderator" },
    fields: [{ name: "Spam", value: "Not allowed", inline: false }],
    footer: { text: "Server rules" },
    image: { url: "https://cdn.example/image.png" }
  });
  assert.match(text, /Rules/);
  assert.match(text, /Be kind/);
  assert.match(text, /Spam: Not allowed/);
  assert.match(text, /Server rules/);
  assert.ok(text.includes("https://cdn.example/image.png"));
});

test("builds public Discord profile context without exposing private account data", () => {
  const text = buildDiscordProfileContext({
    user: { id: "123", username: "ali", globalName: "Ali", bot: false, createdAt: new Date("2020-01-01T00:00:00Z"), avatarURL: () => "https://cdn.example/avatar.png" },
    member: { displayName: "Ali A", joinedAt: new Date("2024-01-01T00:00:00Z"), roles: { cache: new Map([["1", { name: "@everyone" }], ["2", { name: "Member" }]]) } }
  });
  assert.match(text, /ali/);
  assert.match(text, /Ali A/);
  assert.match(text, /Member/);
  assert.doesNotMatch(text, /email|password|token/i);
});

test("includes the replied-to message text and its embed content", async () => {
  const { buildDiscordMessageContext } = await import("../src/message-context.js");
  const text = buildDiscordMessageContext({
    message: { embeds: [] },
    referencedMessage: {
      author: { tag: "Member#1234" },
      content: "What does this announcement mean?",
      embeds: [{ title: "Announcement", description: "Maintenance tonight", fields: [{ name: "Time", value: "9 PM" }] }]
    }
  });
  assert.match(text, /Member#1234/);
  assert.match(text, /What does this announcement mean/);
  assert.match(text, /Maintenance tonight/);
  assert.match(text, /Time: 9 PM/);
});

test("only exposes HTTPS image URLs hosted by Discord CDN", () => {
  const urls = getDiscordEmbedImageUrls([
    { embeds: [
      { image: { url: "https://cdn.discordapp.com/attachments/1/2/photo.png" } },
      { thumbnail: { url: "https://media.discordapp.net/attachments/1/2/thumb.webp" } },
      { image: { url: "http://cdn.discordapp.com/insecure.png" } },
      { image: { url: "https://example.com/external.png" } }
    ] }
  ]);
  assert.equal(urls.length, 2);
  assert.ok(urls.every(url => url.startsWith("https://")));
});
