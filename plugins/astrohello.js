export default {
  name: "astrohello",
  version: "1.0.0",
  description: "A small example showing how ASTRO plugins work.",

  async setup(api) {
    api.registerCommand(
      {
        name: "astrohello",
        description: "Test the ASTRO plugin system"
      },
      async interaction => {
        await interaction.reply({
          content: "ASTRO plugins are working. 👋",
          ephemeral: true
        });
      }
    );

    api.logger.info("Example plugin registered.");
  }
};
