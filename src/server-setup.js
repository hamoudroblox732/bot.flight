const {
  ChannelType,
  PermissionFlagsBits,
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");

const ROLE_DEFINITIONS = [
  { name: "Owner", color: 0xD6B56D, permissions: [PermissionFlagsBits.Administrator] },
  { name: "Unverified", color: 0x777777 },
  { name: "Verified", color: 0xA3A785 },
  { name: "Administration", color: 0xB84A4A, permissions: [PermissionFlagsBits.ManageMessages] },
  { name: "Management", color: 0xA58AC7 },
  { name: "Chief Executive Officer", color: 0xD6B56D },
  { name: "Deputy CEO", color: 0xC6A66A },
  { name: "Chief Operating Officer", color: 0xB89B62 },
  { name: "Chief Human Resources Officer", color: 0xA58AC7 },
  { name: "Head of Flight Operations", color: 0x3977C3 },
  { name: "Head of Cabin Crew", color: 0xD18AAB },
  { name: "Head of Ground Operations", color: 0x58A58C },
  { name: "Head of ATC", color: 0x4B9CA8 },
  { name: "Pilot", color: 0x3977C3 },
  { name: "First Officer", color: 0x5796C9 },
  { name: "Cabin Crew", color: 0xD18AAB },
  { name: "Ground Crew", color: 0x58A58C },
  { name: "ATC", color: 0x4B9CA8 },
  { name: "Pilot Trainee", color: 0x729BD0 },
  { name: "Cabin Crew Trainee", color: 0xD9A8BD },
  { name: "Ground Crew Trainee", color: 0x80B9A4 },
  { name: "ATC Trainee", color: 0x75B7C0 },
  { name: "Pilot Instructor", color: 0x285B9B },
  { name: "Cabin Crew Instructor", color: 0xA85D82 },
  { name: "Ground Crew Instructor", color: 0x397F68 },
  { name: "ATC Instructor", color: 0x317B86 },
  { name: "Stage 1 Trainee", color: 0x8B929B },
  { name: "Stage 2 Trainee", color: 0xA3A785 },
  { name: "Stage 3 Trainee", color: 0xD6B56D },
  { name: "Passenger", color: 0x8A929B },
  { name: "Retired Staff", color: 0x777777 },
  { name: "Suspended", color: 0x555555 }
];

const CATEGORIES = [
{ name:"『 VERIFICATION 』",access:"verification",channels:[{name:"『verify』",type:"text"}]},
{ name:"『 NEWS 』",access:"news",channels:[{name:"『news』",type:"text"},{name:"『announcements』",type:"text"}]},
{ name:"『 COMMUNITY 』",access:"verified",channels:[{name:"『general-chat』",type:"text"},{name:"『feedback』",type:"text"},{name:"『suggestions』",type:"text"},{name:"『media』",type:"text"}]},
{ name:"『 FLIGHTS 』",access:"verified",channels:[{name:"『flight-board』",type:"text"},{name:"『flight-chat』",type:"text"},{name:"『flight-photos』",type:"text"}]},
{ name:"『 TICKETS 』",access:"verified",channels:[{name:"『tickets』",type:"text"}]},
{ name:"『 MANAGEMENT 』",access:["Owner","Management","Chief Executive Officer","Deputy CEO","Chief Operating Officer","Chief Human Resources Officer"],channels:[{name:"『management-chat』",type:"text"},{name:"『management-notes』",type:"text"},{name:"『staff-reports』",type:"text"},{name:"『staff-decisions』",type:"text"}]},
{ name:"『 ADMINISTRATION 』",access:["Owner","Administration"],channels:[{name:"『admin-chat』",type:"text"},{name:"『admin-logs』",type:"text"},{name:"『admin-reports』",type:"text"},{name:"『admin-commands』",type:"text"}]},
{ name:"『 PILOT OPERATIONS 』",access:["Owner","Administration","Management","Chief Executive Officer","Deputy CEO","Chief Operating Officer","Head of Flight Operations","Pilot","First Officer","Pilot Instructor"],channels:[{name:"『pilot-chat』",type:"text"},{name:"『pilot-notices』",type:"text"},{name:"『flight-planning』",type:"text"},{name:"『pilot-reports』",type:"text"},{name:"『pilot-lounge』",type:"voice"}]},
{ name:"『 CABIN CREW 』",access:["Owner","Administration","Management","Chief Executive Officer","Deputy CEO","Chief Operating Officer","Head of Cabin Crew","Cabin Crew","Cabin Crew Instructor"],channels:[{name:"『cabin-chat』",type:"text"},{name:"『cabin-notices』",type:"text"},{name:"『cabin-reports』",type:"text"},{name:"『cabin-lounge』",type:"voice"}]},
{ name:"『 GROUND OPERATIONS 』",access:["Owner","Administration","Management","Chief Executive Officer","Deputy CEO","Chief Operating Officer","Head of Ground Operations","Ground Crew","Ground Crew Instructor"],channels:[{name:"『ground-chat』",type:"text"},{name:"『ground-notices』",type:"text"},{name:"『ground-reports』",type:"text"},{name:"『ground-lounge』",type:"voice"}]},
{ name:"『 ATC OPERATIONS 』",access:["Owner","Administration","Management","Chief Executive Officer","Deputy CEO","Chief Operating Officer","Head of ATC","ATC","ATC Instructor"],channels:[{name:"『atc-chat』",type:"text"},{name:"『atc-notices』",type:"text"},{name:"『atc-reports』",type:"text"},{name:"『atc-control』",type:"voice"}]},
{ name:"『 TRAINING CENTER 』",access:["Owner","Administration","Management","Pilot Instructor","Cabin Crew Instructor","Ground Crew Instructor","ATC Instructor","Pilot Trainee","Cabin Crew Trainee","Ground Crew Trainee","ATC Trainee","Stage 1 Trainee","Stage 2 Trainee","Stage 3 Trainee"],channels:[{name:"『training-chat』",type:"text"},{name:"『training-announcements』",type:"text"},{name:"『training-results』",type:"text"},{name:"『stage-1』",type:"voice"},{name:"『stage-2』",type:"voice"},{name:"『stage-3』",type:"voice"}]},
{ name:"『 TRAINEE ROOMS 』",access:["Owner","Administration","Management","Pilot Instructor","Cabin Crew Instructor","Ground Crew Instructor","ATC Instructor","Pilot Trainee","Cabin Crew Trainee","Ground Crew Trainee","ATC Trainee"],channels:[{name:"『pilot-trainees』",type:"text"},{name:"『cabin-trainees』",type:"text"},{name:"『ground-trainees』",type:"text"},{name:"『atc-trainees』",type:"text"}]},
{ name:"『 STAFF LOUNGE 』",access:"staff",channels:[{name:"『staff-chat』",type:"text"},{name:"『staff-voice』",type:"voice"}]}
];

const STAFF_ROLE_NAMES = ["Owner","Administration","Management","Chief Executive Officer","Deputy CEO","Chief Operating Officer","Chief Human Resources Officer","Head of Flight Operations","Head of Cabin Crew","Head of Ground Operations","Head of ATC","Pilot","First Officer","Cabin Crew","Ground Crew","ATC","Pilot Trainee","Cabin Crew Trainee","Ground Crew Trainee","ATC Trainee","Pilot Instructor","Cabin Crew Instructor","Ground Crew Instructor","ATC Instructor","Stage 1 Trainee","Stage 2 Trainee","Stage 3 Trainee"];

async function ensureRole(guild, def) {
  let role = guild.roles.cache.find(r => r.name === def.name);
  if (!role) {
    role = await guild.roles.create({
      name: def.name,
      color: def.color,
      permissions: def.permissions || [],
      mentionable: false,
      reason: "Karen Flight server structure"
    });
  }
  return role;
}

function categoryOverwrites(guild, roles, access) {
 const overwrites=[{id:guild.roles.everyone.id,deny:[PermissionFlagsBits.ViewChannel]}];
 if(access==="verification"||access==="news"){
  overwrites[0].allow=[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.ReadMessageHistory];
  if(access==="news") overwrites[0].deny.push(PermissionFlagsBits.SendMessages);
  for(const name of ["Unverified","Verified"]){const role=roles.get(name);if(role)overwrites.push({id:role.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.ReadMessageHistory],deny:access==="news"&&name==="Unverified"?[PermissionFlagsBits.SendMessages]:[]});}
  return overwrites;
 }
 const allowed=Array.isArray(access)?access:access==="staff"?STAFF_ROLE_NAMES:["Verified"];
 for(const name of allowed){const role=roles.get(name);if(role)overwrites.push({id:role.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.ReadMessageHistory,PermissionFlagsBits.SendMessages,PermissionFlagsBits.Connect,PermissionFlagsBits.Speak]});}
 return overwrites;
}

async function setupServer(guild) {
  await guild.roles.fetch();
  await guild.channels.fetch();

  const roles = new Map();
  let rolesCreated = 0;
  for (const def of ROLE_DEFINITIONS) {
    const existed = guild.roles.cache.some(r => r.name === def.name);
    const role = await ensureRole(guild, def);
    roles.set(def.name, role);
    if (!existed) rolesCreated++;
  }

  let categoriesCreated = 0;
  let channelsCreated = 0;
  let channelsUpdated = 0;

  for (let i = 0; i < CATEGORIES.length; i++) {
    const group = CATEGORIES[i];
    let category = guild.channels.cache.find(c =>
      c.type === ChannelType.GuildCategory && c.name === group.name
    );
    if (!category) {
      category = await guild.channels.create({
        name: group.name,
        type: ChannelType.GuildCategory,
        position: i,
        permissionOverwrites: categoryOverwrites(guild, roles, group.access),
        reason: "Karen Flight server structure"
      });
      categoriesCreated++;
    } else {
      await category.permissionOverwrites.set(
        categoryOverwrites(guild, roles, group.access),
        "Karen Flight category permissions"
      );
      channelsUpdated++;
    }

    for (const def of group.channels) {
      const type = def.type === "voice" ? ChannelType.GuildVoice : ChannelType.GuildText;
      let channel = guild.channels.cache.find(c =>
        c.type === type && c.name === def.name && c.parentId === category.id
      );
      if (!channel) {
        channel = await guild.channels.create({
          name: def.name,
          type,
          parent: category.id,
          permissionOverwrites: categoryOverwrites(guild, roles, group.access),
          reason: "Karen Flight server structure"
        });
        channelsCreated++;
      } else {
        await channel.permissionOverwrites.set(
          categoryOverwrites(guild, roles, group.access),
          "Karen Flight channel permissions"
        );
        channelsUpdated++;
      }
    }
  }

  const ownerRole = roles.get("Owner");
  if (ownerRole) {
    const ownerMember = await guild.members.fetch(guild.ownerId);
    if (!ownerMember.roles.cache.has(ownerRole.id)) {
      await ownerMember.roles.add(ownerRole, "Assign Karen Flight server owner role");
    }
  }

  return { rolesCreated, categoriesCreated, channelsCreated, channelsUpdated };
}

function attach(client) {
  client.on("guildMemberAdd", async member => {
    try {
      const role = member.guild.roles.cache.find(r => r.name === "Unverified");
      if (role) await member.roles.add(role, "New Karen Flight member");
    } catch (error) {
      console.error("Could not assign Unverified role:", error);
    }
  });

  client.on("interactionCreate", async interaction => {
    if (!interaction.inGuild()) return;


    if (interaction.isChatInputCommand() && interaction.commandName === "setup-first-officer") {
      if (interaction.user.id !== interaction.guild.ownerId) {
        return interaction.reply({ content: "Only the server owner can run this command.", ephemeral: true });
      }
      await interaction.deferReply({ ephemeral: true });
      try {
        await interaction.guild.roles.fetch();

        const quickRoles = [
          { name: "Pilot", color: 0x3977C3 },
          { name: "First Officer", color: 0x5796C9 },
          { name: "Cabin Crew", color: 0xD18AAB }
        ];

        const createdRoles = [];
        const roles = new Map();
        for (const def of quickRoles) {
          const existed = interaction.guild.roles.cache.find(role => role.name === def.name);
          const role = await ensureRole(interaction.guild, def);
          roles.set(def.name, role);
          if (!existed) createdRoles.push(def.name);
        }

        const categoryName = "『 FIRST OFFICER 』";
        let category = interaction.guild.channels.cache.find(channel =>
          channel.type === ChannelType.GuildCategory && channel.name === categoryName
        );

        const allowedRoleNames = [
          "Owner", "Administration", "Management", "Chief Executive Officer",
          "Deputy CEO", "Chief Operating Officer", "Head of Flight Operations",
          "First Officer", "Pilot Instructor"
        ];
        const overwrites = [
          { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] }
        ];
        for (const name of allowedRoleNames) {
          const role = interaction.guild.roles.cache.find(item => item.name === name);
          if (role) {
            overwrites.push({
              id: role.id,
              allow: [
                PermissionFlagsBits.ViewChannel,
                PermissionFlagsBits.ReadMessageHistory,
                PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.Connect,
                PermissionFlagsBits.Speak
              ]
            });
          }
        }

        let categoryCreated = false;
        if (!category) {
          category = await interaction.guild.channels.create({
            name: categoryName,
            type: ChannelType.GuildCategory,
            permissionOverwrites: overwrites,
            reason: "Create First Officer department rooms"
          });
          categoryCreated = true;
        } else {
          await category.permissionOverwrites.set(overwrites, "Update First Officer department permissions");
        }

        const roomDefinitions = [
          { name: "『first-officer-chat』", type: ChannelType.GuildText },
          { name: "『first-officer-notices』", type: ChannelType.GuildText },
          { name: "『first-officer-resources』", type: ChannelType.GuildText },
          { name: "『first-officer-reports』", type: ChannelType.GuildText },
          { name: "『first-officer-lounge』", type: ChannelType.GuildVoice }
        ];

        const createdRooms = [];
        for (const room of roomDefinitions) {
          const exists = interaction.guild.channels.cache.find(channel =>
            channel.parentId === category.id &&
            channel.name === room.name &&
            channel.type === room.type
          );
          if (!exists) {
            await interaction.guild.channels.create({
              name: room.name,
              type: room.type,
              parent: category.id,
              reason: "Create First Officer department rooms"
            });
            createdRooms.push(room.name);
          }
        }

        return interaction.editReply(
          "First Officer department setup complete.\n" +
          "Category: " + categoryName + (categoryCreated ? " (created)" : " (already existed)") + "\n" +
          "Rooms created: " + (createdRooms.length ? createdRooms.join(", ") : "None; all rooms already existed.") + "\n" +
          "Roles created: " + (createdRoles.length ? createdRoles.join(", ") : "None.")
        );
      } catch (error) {
        console.error("First Officer setup failed:", error);
        return interaction.editReply("Setup failed. Make sure the bot has Manage Roles and its role is above the roles it needs to create.");
      }
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "admin-channel-permissions") {
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) &&
          interaction.user.id !== interaction.guild.ownerId) {
        return interaction.reply({ content: "You need Manage Server permission to run this command.", ephemeral: true });
      }

      await interaction.deferReply({ ephemeral: true });
      await interaction.guild.channels.fetch();

      const blockedPermissions = {
        ManageChannels: false,
        AddReactions: false,
        CreatePublicThreads: false,
        CreatePrivateThreads: false
      };

      let updated = 0;
      let failed = 0;

      for (const channel of interaction.guild.channels.cache.values()) {
        if (!channel.permissionOverwrites) continue;

        try {
          const existingTargets = new Set(
            [...channel.permissionOverwrites.cache.values()].map(overwrite => overwrite.id)
          );
          existingTargets.add(interaction.guild.roles.everyone.id);

          for (const targetId of existingTargets) {
            await channel.permissionOverwrites.edit(
              targetId,
              blockedPermissions,
              { reason: "Karen Flight server-wide channel permission lockdown" }
            );
          }
          updated++;
        } catch (error) {
          failed++;
          console.error(`Could not update permissions for channel ${channel.id}:`, error);
        }
      }

      return interaction.editReply(
        "Server-wide channel permissions updated.\n" +
        "Disabled in every manageable channel: Manage Channels, Add Reactions, Create Public Threads, and Create Private Threads.\n" +
        `Channels updated: ${updated}. Failed: ${failed}.\n` +
        "Administrator permissions still bypass channel restrictions."
      );
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "sync-channel-role-permissions") {
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) &&
          interaction.user.id !== interaction.guild.ownerId) {
        return interaction.reply({ content: "You need Manage Server permission to run this command.", ephemeral: true });
      }

      await interaction.deferReply({ ephemeral: true });
      try {
        await interaction.guild.roles.fetch();
        await interaction.guild.channels.fetch();

        const roles = new Map();
        for (const def of ROLE_DEFINITIONS) {
          const role = interaction.guild.roles.cache.find(item => item.name === def.name);
          if (role) roles.set(def.name, role);
        }

        let categoriesUpdated = 0;
        let channelsUpdated = 0;
        let failed = 0;

        for (const group of CATEGORIES) {
          const category = interaction.guild.channels.cache.find(channel =>
            channel.type === ChannelType.GuildCategory && channel.name === group.name
          );
          if (!category) continue;

          const overwrites = categoryOverwrites(interaction.guild, roles, group.access);
          try {
            await category.permissionOverwrites.set(overwrites, "Sync channel permissions by staff role");
            categoriesUpdated++;
          } catch (error) {
            failed++;
            console.error(`Could not sync category ${category.id}:`, error);
          }

          for (const channel of interaction.guild.channels.cache.filter(item => item.parentId === category.id).values()) {
            try {
              await channel.permissionOverwrites.set(overwrites, "Sync channel permissions by staff role");
              channelsUpdated++;
            } catch (error) {
              failed++;
              console.error(`Could not sync channel ${channel.id}:`, error);
            }
          }
        }

        const firstOfficerCategory = interaction.guild.channels.cache.find(channel =>
          channel.type === ChannelType.GuildCategory && channel.name === "『 FIRST OFFICER 』"
        );
        if (firstOfficerCategory) {
          const allowedNames = [
            "Owner", "Administration", "Management", "Chief Executive Officer",
            "Deputy CEO", "Chief Operating Officer", "Head of Flight Operations",
            "First Officer", "Pilot Instructor"
          ];
          const overwrites = [
            { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] }
          ];
          for (const name of allowedNames) {
            const role = roles.get(name);
            if (role) overwrites.push({
              id: role.id,
              allow: [
                PermissionFlagsBits.ViewChannel,
                PermissionFlagsBits.ReadMessageHistory,
                PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.Connect,
                PermissionFlagsBits.Speak
              ]
            });
          }

          try {
            await firstOfficerCategory.permissionOverwrites.set(overwrites, "Sync First Officer permissions");
            categoriesUpdated++;
          } catch (error) {
            failed++;
            console.error("Could not sync First Officer category:", error);
          }

          for (const channel of interaction.guild.channels.cache.filter(item => item.parentId === firstOfficerCategory.id).values()) {
            try {
              await channel.permissionOverwrites.set(overwrites, "Sync First Officer room permissions");
              channelsUpdated++;
            } catch (error) {
              failed++;
              console.error(`Could not sync First Officer room ${channel.id}:`, error);
            }
          }
        }

        return interaction.editReply(
          "Role-based channel permissions sync finished.\n" +
          `Categories updated: ${categoriesUpdated}. Channels updated: ${channelsUpdated}. Failed: ${failed}.\n` +
          "This replaces existing permission overwrites in the matched departments with the configured role access."
        );
      } catch (error) {
        console.error("Role permission sync failed:", error);
        return interaction.editReply("Permission sync failed. Check the bot's Manage Channels permission.");
      }
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "setup-server") {
      if (interaction.user.id !== interaction.guild.ownerId) {
        return interaction.reply({ content: "Only the server owner can run this command.", ephemeral: true });
      }
      await interaction.deferReply({ ephemeral: true });
      try {
        const result = await setupServer(interaction.guild);
        return interaction.editReply(
          `Karen Flight setup complete. Roles created: ${result.rolesCreated}; categories created: ${result.categoriesCreated}; channels created: ${result.channelsCreated}; existing channels updated: ${result.channelsUpdated}. No messages were posted in channels.`
        );
      } catch (error) {
        console.error("Karen Flight setup failed:", error);
        return interaction.editReply("Setup failed. Check the bot's Manage Roles, Manage Channels, and View Channels permissions, and make sure the bot's role is above the roles it creates.");
      }
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "delete-server-channels") {
      if (interaction.user.id !== interaction.guild.ownerId) {
        return interaction.reply({ content: "Only the server owner can run this command.", ephemeral: true });
      }
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("kf-delete-all-confirm").setLabel("Confirm channel deletion").setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId("kf-delete-all-cancel").setLabel("Cancel").setStyle(ButtonStyle.Secondary)
      );
      return interaction.reply({
        content: `This will delete every channel the bot can manage in **${interaction.guild.name}**, including categories, text channels, voice channels, and ticket channels. Roles will NOT be deleted. Confirm?`,
        components: [row],
        ephemeral: true
      });
    }

    if (interaction.isButton() && ["kf-delete-all-confirm", "kf-delete-all-cancel"].includes(interaction.customId)) {
      if (interaction.user.id !== interaction.guild.ownerId) {
        return interaction.reply({ content: "Only the server owner can confirm this action.", ephemeral: true });
      }
      if (interaction.customId === "kf-delete-all-cancel") {
        return interaction.update({ content: "Channel deletion cancelled.", components: [] });
      }

      await interaction.update({ content: "Deleting channels...", components: [] });
      await interaction.guild.channels.fetch();
      let deleted = 0;
      let failed = 0;
      const channels = [...interaction.guild.channels.cache.values()]
        .filter(channel => channel.deletable)
        .sort((a, b) => {
          if (a.type === ChannelType.GuildCategory) return 1;
          if (b.type === ChannelType.GuildCategory) return -1;
          return 0;
        });

      for (const channel of channels) {
        try {
          await channel.delete("Karen Flight owner requested full channel cleanup");
          deleted++;
        } catch (error) {
          failed++;
          console.error(`Could not delete channel ${channel.id}:`, error);
        }
      }

      return interaction.editReply({
        content: `Channel cleanup finished. Deleted: ${deleted}. Failed or not manageable: ${failed}. Roles were left untouched.`,
        components: []
      });
    }
  });
}

module.exports = attach;
