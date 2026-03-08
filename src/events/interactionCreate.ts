import { URL } from 'node:url';
import { Events } from 'discord.js';
import { loadCommands } from '../util/loaders.ts';
import { logger } from '../util/logger.ts';
import type { Event } from './index.ts';

const commands = await loadCommands(new URL('../commands/', import.meta.url));

export default {
	name: Events.InteractionCreate,
	async execute(interaction) {
		if (interaction.isCommand()) {
			logger.info(
				{
					commandName: interaction.commandName,
					user: {
						tag: interaction.user.tag,
						id: interaction.user.id,
					},
					guildId: interaction.guildId,
					channelId: interaction.channelId,
				},
				'Received command interaction',
			);

			const command = commands.get(interaction.commandName);

			if (!command) {
				logger.warn({ commandName: interaction.commandName }, 'Command not found');
				throw new Error(`Command '${interaction.commandName}' not found.`);
			}

			await command.execute(interaction);
		}
	},
} satisfies Event<Events.InteractionCreate>;
