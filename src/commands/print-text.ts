import process from 'node:process';
import { spawn } from 'node:child_process';
import { ApplicationCommandOptionType, ChatInputCommandInteraction } from 'discord.js';
import type { Command } from './index.ts';

const MAX_MESSAGE_LENGTH = 500;

export default {
	data: {
		name: 'print-text',
		description: 'Print a text message.',
		options: [
			{
				name: 'message',
				description: 'Message to print.',
				type: ApplicationCommandOptionType.String,
				max_length: MAX_MESSAGE_LENGTH,
				required: true,
			},
		],
	},
	async execute(interaction: ChatInputCommandInteraction) {
		await interaction.deferReply();

		const message = interaction.options.getString('message', true);
		if (message.length > MAX_MESSAGE_LENGTH) {
			await interaction.editReply(`Message is too long. Max length is ${MAX_MESSAGE_LENGTH} characters.`);
			return;
		}

		const printableMessage = `Message from ${interaction.user.tag} (${interaction.user.id}):\n\n${message}\n`;
		const printerName = process.env.EPSON_PRINTER ?? 'EPSON';

		try {
			await new Promise<void>((resolve, reject) => {
				const printerProcess = spawn('lp', ['-d', printerName], { stdio: ['pipe', 'ignore', 'pipe'] });
				let errorOutput = '';

				printerProcess.stderr.on('data', (chunk: Buffer) => {
					errorOutput += chunk.toString();
				});

				printerProcess.on('error', reject);
				printerProcess.on('close', (code) => {
					if (code === 0) {
						resolve();
						return;
					}

					reject(new Error(errorOutput.trim() || `lp exited with code ${code ?? 'unknown'}`));
				});

				printerProcess.stdin.end(printableMessage);
			});

			await interaction.editReply(`Printed to '${printerName}'.`);
		} catch (error) {
			const reason = error instanceof Error ? error.message : 'Unknown printer error';
			await interaction.editReply(`Failed to print to '${printerName}': ${reason}`);
		}
	},
} satisfies Command;
