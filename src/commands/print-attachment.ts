import process from 'node:process';
import { spawn } from 'node:child_process';
import { ApplicationCommandOptionType, ChatInputCommandInteraction } from 'discord.js';
import type { Command } from './index.ts';

const MAX_ATTACHMENT_BYTES = Number.parseInt(
	process.env.MAX_ATTACHMENT_BYTES ?? process.env.MAX_IMAGE_BYTES ?? '10485760',
	10,
);
const TEXT_FILE_EXTENSIONS = new Set(['txt', 'md', 'csv', 'tsv', 'json', 'log', 'xml', 'yaml', 'yml']);

function getLowercaseExtension(fileName: string): string | null {
	const lastDotIndex = fileName.lastIndexOf('.');
	if (lastDotIndex < 0 || lastDotIndex === fileName.length - 1) {
		return null;
	}

	return fileName.slice(lastDotIndex + 1).toLowerCase();
}

function isImageAttachment(contentType: string | null, fileName: string): boolean {
	if (contentType?.startsWith('image/')) {
		return true;
	}

	const extension = getLowercaseExtension(fileName);
	return extension !== null && ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'tif', 'tiff'].includes(extension);
}

function isTextAttachment(contentType: string | null, fileName: string): boolean {
	if (contentType?.startsWith('text/')) {
		return true;
	}

	if (contentType && ['application/json', 'application/xml'].includes(contentType)) {
		return true;
	}

	const extension = getLowercaseExtension(fileName);
	return extension !== null && TEXT_FILE_EXTENSIONS.has(extension);
}

export default {
	data: {
		name: 'print-attachment',
		description: 'Print an image or text attachment.',
		options: [
			{
				name: 'attachment',
				description: 'Attachment to print (image or text).',
				type: ApplicationCommandOptionType.Attachment,
				required: true,
			},
		],
	},
	async execute(interaction: ChatInputCommandInteraction) {
		await interaction.deferReply();

		const attachment = interaction.options.getAttachment('attachment', true);
		const contentType = attachment.contentType;
		const isImage = isImageAttachment(contentType, attachment.name);
		const isText = isTextAttachment(contentType, attachment.name);

		if (!isImage && !isText) {
			await interaction.editReply('Attachment must be an image or text file.');
			return;
		}

		if (Number.isFinite(MAX_ATTACHMENT_BYTES) && attachment.size > MAX_ATTACHMENT_BYTES) {
			await interaction.editReply(`Attachment is too large. Max size is ${MAX_ATTACHMENT_BYTES} bytes.`);
			return;
		}

		const response = await fetch(attachment.url);
		if (!response.ok) {
			await interaction.editReply(`Failed to download attachment: HTTP ${response.status}`);
			return;
		}

		const attachmentBytes = Buffer.from(await response.arrayBuffer());
		const printerName = process.env.EPSON_PRINTER ?? 'EPSON';
		const printArgs = isImage ? ['-d', printerName, '-o', 'fit-to-page'] : ['-d', printerName];

		try {
			await new Promise<void>((resolve, reject) => {
				const printerProcess = spawn('lp', printArgs, {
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

				printerProcess.stdin.end(attachmentBytes);
			});

			await interaction.editReply(`Printed attachment to '${printerName}'.`);
		} catch (error) {
			const reason = error instanceof Error ? error.message : 'Unknown printer error';
			await interaction.editReply(`Failed to print attachment to '${printerName}': ${reason}`);
		}
	},
} satisfies Command;
