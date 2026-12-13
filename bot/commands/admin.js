"use strict";

const { MessageFlags, SlashCommandBuilder } = require("discord.js");
const { embed, isOwnerAdmin } = require("../helpers");
const store = require("../adminStore");

module.exports = {
  adminOnly: true,
  data: new SlashCommandBuilder()
    .setName("admin")
    .setDescription("Manage who can use HAWK SMP admin commands")
    .addSubcommand((sub) => sub.setName("add").setDescription("Give a member access to admin commands")
      .addUserOption((o) => o.setName("user").setDescription("Discord member").setRequired(true)))
    .addSubcommand((sub) => sub.setName("remove").setDescription("Remove a member's access to admin commands")
      .addUserOption((o) => o.setName("user").setDescription("Discord member").setRequired(true)))
    .addSubcommand((sub) => sub.setName("list").setDescription("Show members added as bot admins")),
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    if (sub !== "list" && !isOwnerAdmin(interaction)) {
      throw new Error("Only the server owner, a server Administrator, or the admin role can add or remove admins.");
    }
    let text;
    if (sub === "list") {
      const ids = store.list();
      text = ids.length ? ids.map((id) => `<@${id}>`).join("\n") : "No extra admins yet.";
    } else {
      const user = interaction.options.getUser("user", true);
      if (user.bot) throw new Error("Choose a human member, not a bot.");
      if (sub === "add") {
        text = store.add(user.id) ? `<@${user.id}> can now use admin commands.` : `<@${user.id}> is already an admin.`;
      } else {
        text = store.remove(user.id) ? `<@${user.id}> can no longer use admin commands.` : `<@${user.id}> was not in the admin list.`;
      }
    }
    await interaction.reply({ embeds: [embed("Admins", text, null)], flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
  }
};
