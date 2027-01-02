import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class MailSnailApi implements ICredentialType {
	name = 'mailSnailApi';

	displayName = 'MailSnail API';

	icon: Icon = { light: 'file:../icons/mailsnail.svg', dark: 'file:../icons/mailsnail.dark.svg' };

	documentationUrl = 'https://mailsnail.dev/developers?utm_source=n8n#api-key';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description:
				'A MailSnail API key (msk_live_… mails letters from a prepaid balance; msk_test_… runs every step and mails nothing). Make one with POST https://api.mailsnail.dev/v1/accounts, no sign-up needed.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.mailsnail.dev',
			url: '/v1/balance',
			method: 'GET',
		},
	};
}
