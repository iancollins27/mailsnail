import {
	NodeConnectionTypes,
	type INodeProperties,
	type INodeType,
	type INodeTypeDescription,
} from 'n8n-workflow';

const showForLetter = { resource: ['letter'] };

/** The five lines of a US mailing address, sent as `<key>.address_line1` and so on. */
function addressFields(
	key: 'to' | 'from',
	label: string,
	operation: string[],
): INodeProperties[] {
	const show = { resource: ['letter'], operation };
	const field = (
		name: string,
		displayName: string,
		required: boolean,
		description: string,
		placeholder?: string,
	): INodeProperties => ({
		displayName: `${label} ${displayName}`,
		name: `${key}_${name}`,
		type: 'string',
		default: '',
		required,
		placeholder,
		description,
		displayOptions: { show },
		routing: { send: { type: 'body', property: `${key}.${name}` } },
	});
	return [
		field('name', 'Name', true, 'The person or company this line of the address names', 'Jane Doe'),
		field('address_line1', 'Address Line 1', true, 'Street address', '1 Main St'),
		field('address_line2', 'Address Line 2', false, 'Apartment, suite or unit, if any'),
		field('address_city', 'City', true, 'City', 'Brooklyn'),
		field('address_state', 'State', true, 'Two-letter state code', 'NY'),
		field('address_zip', 'ZIP Code', true, 'Five-digit ZIP, or ZIP+4', '11201'),
	];
}

export class MailSnail implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'MailSnail',
		name: 'mailSnail',
		icon: { light: 'file:../../icons/mailsnail.svg', dark: 'file:../../icons/mailsnail.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description:
			'Mail real USPS letters and certified mail: check the address, get a free PDF proof with the exact price, mail it, track it',
		defaults: {
			name: 'MailSnail',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'mailSnailApi',
				required: true,
			},
		],
		requestDefaults: {
			baseURL: 'https://api.mailsnail.dev',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Letter',
						value: 'letter',
					},
				],
				default: 'letter',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: showForLetter },
				options: [
					{
						name: 'Cancel',
						value: 'cancel',
						action: 'Cancel a letter before it prints',
						description:
							'Take a letter back before printing starts (usually possible for about a day) and return its price to the balance',
						routing: {
							request: {
								method: 'POST',
								url: '=/v1/letters/{{ encodeURIComponent($parameter.receiptToken) }}/cancel',
							},
						},
					},
					{
						name: 'Get',
						value: 'get',
						action: 'Get the status of a letter',
						description:
							'Status of a mailed letter, with USPS tracking for certified mail, by its receipt token',
						routing: {
							request: {
								method: 'GET',
								url: '=/v1/letters/{{ encodeURIComponent($parameter.receiptToken) }}',
							},
						},
					},
					{
						name: 'Get Balance',
						value: 'getBalance',
						action: 'Get the prepaid balance',
						description:
							'What is left on the key’s balance, and how a person adds funds if it is short',
						routing: {
							request: { method: 'GET', url: '/v1/balance' },
						},
					},
					{
						name: 'Preview',
						value: 'preview',
						action: 'Preview a letter and get its exact price',
						description:
							'Make a free PDF proof of the letter with its exact price. Nothing is mailed or charged; the proof can be mailed for 7 days.',
						routing: {
							request: { method: 'POST', url: '/v1/preview' },
						},
					},
					{
						name: 'Send',
						value: 'send',
						action: 'Mail a previewed letter',
						description:
							'Mail exactly the proof at exactly the quoted price, paid from the key’s prepaid balance. A draft is mailed once.',
						routing: {
							request: { method: 'POST', url: '/v1/letters' },
						},
					},
					{
						name: 'Verify Address',
						value: 'verifyAddress',
						action: 'Verify a US mailing address',
						description:
							'Check a US address against USPS records. Free; answers deliverable, undeliverable or unknown.',
						routing: {
							request: { method: 'POST', url: '/v1/verify' },
						},
					},
				],
				default: 'preview',
			},

			// Verify Address
			...[
				['address_line1', 'Address Line 1', true, '1 Main St'],
				['address_line2', 'Address Line 2', false, ''],
				['address_city', 'City', true, 'Brooklyn'],
				['address_state', 'State', true, 'NY'],
				['address_zip', 'ZIP Code', true, '11201'],
			].map(
				([name, displayName, required, placeholder]): INodeProperties => ({
					displayName: displayName as string,
					name: name as string,
					type: 'string',
					default: '',
					required: required as boolean,
					placeholder: (placeholder as string) || undefined,
					displayOptions: { show: { resource: ['letter'], operation: ['verifyAddress'] } },
					routing: { send: { type: 'body', property: name as string } },
				}),
			),

			// Preview: recipient, sender, content, options
			...addressFields('to', 'Recipient', ['preview']),
			...addressFields('from', 'Sender', ['preview']),
			{
				displayName: 'Content',
				name: 'content',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['letter'], operation: ['preview'] } },
				options: [
					{ name: 'Letter Text', value: 'text' },
					{ name: 'PDF URL', value: 'pdf' },
				],
				default: 'text',
				required: true,
				description: 'Typed text that MailSnail lays out, or a public URL of a finished PDF',
			},
			{
				displayName: 'Letter Text',
				name: 'bodyText',
				type: 'string',
				typeOptions: { rows: 8 },
				default: '',
				required: true,
				displayOptions: { show: { resource: ['letter'], operation: ['preview'], content: ['text'] } },
				description:
					'The body of the letter. The addresses are printed from the fields above; the proof shows exactly what is mailed.',
				routing: { send: { type: 'body', property: 'body_text' } },
			},
			{
				displayName: 'PDF URL',
				name: 'fileUrl',
				type: 'string',
				default: '',
				required: true,
				placeholder: 'https://example.com/letter.pdf',
				displayOptions: { show: { resource: ['letter'], operation: ['preview'], content: ['pdf'] } },
				description: 'A public URL of the PDF to print, US Letter size',
				routing: { send: { type: 'body', property: 'file_url' } },
			},
			{
				displayName: 'Mail Class',
				name: 'extraService',
				type: 'options',
				displayOptions: { show: { resource: ['letter'], operation: ['preview'] } },
				options: [
					{ name: 'First-Class', value: 'none' },
					{ name: 'Certified Mail', value: 'certified' },
					{
						name: 'Certified Mail With Electronic Return Receipt',
						value: 'certified_return_receipt_electronic',
					},
					{ name: 'Certified Mail With Green Card Return Receipt', value: 'certified_return_receipt' },
				],
				default: 'none',
				required: true,
				description:
					'First-Class, or USPS Certified Mail with or without a return receipt. The proof’s amount_cents is the exact price.',
				routing: {
					send: {
						type: 'body',
						property: 'extra_service',
						value: '={{ $value === "none" ? undefined : $value }}',
					},
				},
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add option',
				default: {},
				displayOptions: { show: { resource: ['letter'], operation: ['preview'] } },
				options: [
					{
						displayName: 'Color',
						name: 'color',
						type: 'boolean',
						default: false,
						description: 'Whether to print in color',
						routing: { send: { type: 'body', property: 'color' } },
					},
					{
						displayName: 'Double-Sided',
						name: 'doubleSided',
						type: 'boolean',
						default: false,
						description: 'Whether to print on both sides of each sheet',
						routing: { send: { type: 'body', property: 'double_sided' } },
					},
				],
			},

			// Send
			{
				displayName: 'Draft ID',
				name: 'draftId',
				type: 'string',
				default: '',
				required: true,
				displayOptions: { show: { resource: ['letter'], operation: ['send'] } },
				description:
					'The draft_id that Preview returned. Only a proof made with the same API key can be mailed.',
				routing: { send: { type: 'body', property: 'draft_id' } },
			},

			// Get, Cancel
			{
				displayName: 'Receipt Token',
				name: 'receiptToken',
				type: 'string',
				default: '',
				required: true,
				typeOptions: { password: true },
				displayOptions: { show: { resource: ['letter'], operation: ['get', 'cancel'] } },
				description: 'The receipt_token that Send returned',
			},
		],
	};
}
