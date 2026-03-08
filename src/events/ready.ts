import { Events } from 'discord.js';
import type { Event } from './index.ts';
import { logger } from '../util/logger.ts';

export default {
	name: Events.ClientReady,
	once: true,
	async execute(client) {
		logger.info({ user: client.user.tag }, 'Ready');
	},
} satisfies Event<Events.ClientReady>;
