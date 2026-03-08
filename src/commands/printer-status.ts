import process from 'node:process';
import { spawn } from 'node:child_process';
import type { ChatInputCommandInteraction } from 'discord.js';
import type { Command } from './index.ts';

const MAX_REPLY_BODY_LENGTH = 1800;

function truncateText(text: string, maxLength: number): string {
	if (text.length <= maxLength) {
		return text;
	}

	return `${text.slice(0, maxLength)}\n... (truncated)`;
}

export default {
	data: {
		name: 'printer-status',
		description: 'Get printer status.',
	},
	async execute(interaction: ChatInputCommandInteraction) {
		await interaction.deferReply();

		const printerName = process.env.EPSON_PRINTER ?? 'EPSON';

		try {
			const statusOutput = await new Promise<string>((resolve, reject) => {
				const statusProcess = spawn('lpstat', ['-p', printerName, '-l'], {
					stdio: ['ignore', 'pipe', 'pipe'],
				});
				let stdout = '';
				let stderr = '';

				statusProcess.stdout.on('data', (chunk: Buffer) => {
					stdout += chunk.toString();
				});

				statusProcess.stderr.on('data', (chunk: Buffer) => {
					stderr += chunk.toString();
				});

				statusProcess.on('error', reject);
				statusProcess.on('close', (code) => {
					if (code === 0) {
						resolve(stdout.trim() || `No status output for '${printerName}'.`);
						return;
					}

					reject(new Error(stderr.trim() || `lpstat exited with code ${code ?? 'unknown'}`));
				});
			});

			const safeBody = truncateText(statusOutput.replaceAll('```', "'''"), MAX_REPLY_BODY_LENGTH);
			await interaction.editReply(`Printer '${printerName}' status:\n\`\`\`\n${safeBody}\n\`\`\``);
		} catch (error) {
			const reason = error instanceof Error ? error.message : 'Unknown status error';
			await interaction.editReply(`Failed to get status for '${printerName}': ${reason}`);
		}
	},
} satisfies Command;
