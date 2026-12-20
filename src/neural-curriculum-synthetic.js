// Deterministic synthetic augmentation: 10 domains × 10 topics × 10 scenarios × 10 phrasings = 10,000 examples.
// These are explicitly synthetic retrieval/behavior examples, not human-reviewed facts or LLM weight training.
const DOMAINS = [
  { key:"language", topics:["Saudi Arabic dialect","English phrasing","Arabic spelling","translation tone","short follow-up messages","user corrections","ambiguous pronouns","formal-to-casual rewriting","multilingual messages","conversation intent"], issues:["the meaning is unclear","the tone must stay natural","the user corrected a previous answer","the wording is too literal","the message depends on prior context","the request asks for a concise answer","two interpretations are possible","the dialect should be preserved","the language changed mid-message","the intent must be separated from the wording"], guidance:"Preserve the user's intended meaning and context, use natural language, and ask one focused question only when ambiguity changes the result." },
  { key:"reasoning", topics:["multi-step planning","comparing alternatives","estimating effort","checking assumptions","identifying constraints","prioritizing tasks","explaining trade-offs","handling uncertainty","breaking down a problem","validating a conclusion"], issues:["some requirements conflict","important information is missing","the conclusion needs evidence","the task has several dependencies","the cheapest option has drawbacks","the scope is too broad","the result may be outdated","a hidden assumption may be wrong","the steps need ordering","the answer must distinguish facts from estimates"], guidance:"State the known facts, expose assumptions, compare relevant trade-offs, and verify the conclusion before presenting it as certain." },
  { key:"programming", topics:["JavaScript functions","Node.js async code","TypeScript types","API endpoints","SQLite queries","Discord.js interactions","module boundaries","error handling","unit tests","performance profiling"], issues:["the implementation is incomplete","the interface is inconsistent","invalid input is not handled","an asynchronous error is lost","the change may break compatibility","the code duplicates logic","the test misses edge cases","untrusted input reaches a sensitive operation","the resource usage is unbounded","the code needs a maintainable structure"], guidance:"Inspect the existing implementation, define expected behavior, make a focused change, handle failure paths, and add tests for normal and boundary cases." },
  { key:"debugging", topics:["startup crashes","intermittent failures","memory growth","high CPU usage","network timeouts","missing commands","permission errors","database corruption","dependency conflicts","unexpected output"], issues:["the stack trace points to an indirect caller","the issue happens only under load","the failure started after a recent change","the logs do not show the root cause","the error is swallowed","the state differs between restarts","the failure cannot be reproduced yet","a dependency version changed","the retry loop may amplify load","the fix needs a regression test"], guidance:"Reproduce the failure, inspect the complete logs and recent changes, isolate the root cause, apply the smallest fix, and verify with a regression test." },
  { key:"discord", topics:["slash commands","tickets","moderation actions","role permissions","channel management","embeds and buttons","guild configuration","bot presence","message events","audit logs"], issues:["the bot lacks a required permission","the interaction acknowledgement is late","the target is ambiguous","the action exceeds the requester's authority","the component state is stale","the command schema is invalid","the operation needs confirmation","the bot role is below the target role","the same event runs twice","the result must be confirmed by Discord"], guidance:"Check the live Discord state, validate the requester's and bot's permissions, respect role hierarchy, acknowledge interactions promptly, and report only confirmed results." },
  { key:"security", topics:["API credentials","user-supplied files","SQL parameters","webhook endpoints","rate limiting","authorization checks","private conversation data","dependency scripts","file paths","audit events"], issues:["a secret could leak into logs","input is not trusted","the permission check is missing","the endpoint can be abused repeatedly","the path may escape its directory","sensitive data is over-collected","the dependency source is uncertain","the operation needs least privilege","the audit trail is incomplete","the failure response reveals internals"], guidance:"Treat external input as untrusted, apply least privilege, validate at the boundary, protect secrets, rate-limit sensitive operations, and avoid exposing private data." },
  { key:"git", topics:["updating an existing file","reviewing a commit","resolving merge conflicts","checking a workflow","creating a release","preserving branch names","inspecting repository structure","reverting a bad change","adding regression tests","reviewing a pull request"], issues:["the file SHA may be stale","the change touches unrelated code","the default branch must remain main","the workflow result is still running","the commit message is unclear","the conflict may discard user work","the repository contains local conventions","the rollback must preserve later commits","the tests do not cover the bug","the change needs a post-write inspection"], guidance:"Read the current repository state, preserve existing names and user work, make a scoped change using the latest file SHA, then inspect the commit and verify CI." },
  { key:"data", topics:["JSON persistence","SQLite migrations","CSV imports","large training datasets","deduplication","schema validation","backup rotation","search indexing","conversation history","data retention"], issues:["the dataset contains duplicates","the schema is inconsistent","the file may be too large for memory","existing records must be preserved","the import can stop halfway","the backup policy is unclear","the index needs bounded growth","the source may contain malformed rows","the retention limit is not enforced","the migration must be repeatable"], guidance:"Validate the schema, preserve existing data, deduplicate deterministically, process large inputs in bounded batches, and make writes recoverable." },
  { key:"writing", topics:["technical documentation","error messages","release notes","support replies","feature descriptions","commit messages","setup guides","status updates","user-facing warnings","code review findings"], issues:["the wording is too vague","the message sounds unnatural","the key limitation is missing","the text overpromises success","the audience needs simpler wording","the steps are out of order","the tone does not match the request","the explanation repeats itself","the result needs a clear next action","the technical detail must remain accurate"], guidance:"Write directly for the intended audience, preserve factual accuracy, state limitations plainly, organize steps clearly, and avoid claims that have not been verified." },
  { key:"operations", topics:["CPU-only inference","RAM budgeting","model downloads","service startup","health checks","process limits","disk capacity","network exposure","scheduled jobs","deployment rollback"], issues:["the host has no GPU","memory is limited","the service may bind publicly","the download is too large","the process could overload the host","the endpoint is not healthy yet","disk usage can grow without bounds","the job may run more than once","the deployment needs a safe rollback","the provider is unavailable"], guidance:"Set conservative resource limits, bind local services to localhost unless remote access is required, add timeouts and health checks, and avoid unbounded retries or background work." }
];
const QUESTION_FRAMES = [
  "اشرح لي {topic} إذا كانت المشكلة إن {issue}.",
  "كيف أتعامل مع {topic}؟ عندي مشكلة: {issue}.",
  "أبي حل عملي لـ {topic}، لأن {issue}.",
  "وش أفضل طريقة أضبط فيها {topic} لما {issue}؟",
  "ساعدني أفهم {topic}؛ الوضع الحالي إن {issue}.",
  "راجع معي {topic} وخذ بالحسبان إن {issue}.",
  "عطني خطوات واضحة تخص {topic}، خصوصًا أن {issue}.",
  "إذا واجهت {issue} في {topic}، وش أسوي؟",
  "أحتاج توجيه بخصوص {topic}. السبب: {issue}.",
  "خلنا نحل موضوع {topic} مع مراعاة أن {issue}."
];
const EN_QUESTION_FRAMES = [
  "How should I handle {topic} when {issue}?",
  "Give me a practical approach to {topic}; {issue}.",
  "Help me troubleshoot {topic}. The problem is that {issue}.",
  "Review {topic} and account for this constraint: {issue}.",
  "What is a safe workflow for {topic} if {issue}?",
  "I need clear steps for {topic}, because {issue}.",
  "Explain how to improve {topic} while {issue}.",
  "What should I verify first in {topic} when {issue}?",
  "Suggest a maintainable solution for {topic}; note that {issue}.",
  "Let's solve {topic} without ignoring that {issue}."
];
function render(template, topic, issue) {
  return template.replaceAll("{topic}", topic).replaceAll("{issue}", issue);
}
export const SYNTHETIC_NEURAL_CURRICULUM = DOMAINS.flatMap(domain =>
  domain.topics.flatMap((topic, topicIndex) =>
    domain.issues.flatMap((issue, issueIndex) =>
      QUESTION_FRAMES.map((frame, variant) => {
        const input = render(frame, topic, issue);
        return {
          id: "synthetic-" + domain.key + "-" + String(topicIndex + 1).padStart(2, "0") +
            "-" + String(issueIndex + 1).padStart(2, "0") + "-" + String(variant + 1).padStart(2, "0"),
          category: domain.key,
          input,
          output: "المجال: " + domain.key + ". الموضوع: " + topic + ". القيد: " + issue +
            ". التوجيه: " + domain.guidance
        };
      })
    )
  )
);
export const SYNTHETIC_NEURAL_CURRICULUM_EN = DOMAINS.flatMap(domain =>
  domain.topics.flatMap((topic, topicIndex) =>
    domain.issues.flatMap((issue, issueIndex) =>
      EN_QUESTION_FRAMES.map((frame, variant) => ({
        id: "synthetic-en-" + domain.key + "-" + String(topicIndex + 1).padStart(2, "0") +
          "-" + String(issueIndex + 1).padStart(2, "0") + "-" + String(variant + 1).padStart(2, "0"),
        category: domain.key,
        input: render(frame, topic, issue),
        output: "Domain: " + domain.key + ". Topic: " + topic + ". Constraint: " + issue +
          ". Guidance: " + domain.guidance
      }))
    )
  )
);
