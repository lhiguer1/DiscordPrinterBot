import process from 'node:process';
import { spawn } from 'node:child_process';
import { ApplicationCommandOptionType, ChatInputCommandInteraction } from 'discord.js';
import type { Command } from './index.ts';

const MAX_IMAGE_BYTES = Number.parseInt(process.env.MAX_IMAGE_BYTES ?? '10485760', 10);

export default {
	data: {
		name: 'print-image',
		description: 'Print an image attachment.',
		options: [
			{
				name: 'image',
				description: 'Image to print.',
				type: ApplicationCommandOptionType.Attachment,
				required: true,
			},
		],
	},
	async execute(interaction: ChatInputCommandInteraction) {
		await interaction.deferReply();

		const attachment = interaction.options.getAttachment('image', true);
		if (attachment.contentType && !attachment.contentType.startsWith('image/')) {
			await interaction.editReply('Attachment must be an image.');
			return;
		}

		if (Number.isFinite(MAX_IMAGE_BYTES) && attachment.size > MAX_IMAGE_BYTES) {
			await interaction.editReply(`Image is too large. Max size is ${MAX_IMAGE_BYTES} bytes.`);
			return;
		}

		const response = await fetch(attachment.url);
		if (!response.ok) {
			await interaction.editReply(`Failed to download image: HTTP ${response.status}`);
			return;
		}

		const imageBytes = Buffer.from(await response.arrayBuffer());
		const printerName = process.env.EPSON_PRINTER ?? 'EPSON';

		try {
			await new Promise<void>((resolve, reject) => {
				const printerProcess = spawn('lp', ['-d', printerName, '-o', 'fit-to-page'], {
					stdio: ['pipe', 'ignore', 'pipe'],
				});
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

				printerProcess.stdin.end(imageBytes);
			});

			await interaction.editReply(`Printed image to '${printerName}'.`);
		} catch (error) {
			const reason = error instanceof Error ? error.message : 'Unknown printer error';
			await interaction.editReply(`Failed to print image to '${printerName}': ${reason}`);
		}
	},
} satisfies Command;
