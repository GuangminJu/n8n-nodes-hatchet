import type {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
} from 'n8n-workflow';
import { DEFAULT_BASE_URL } from '../values/BaseUrl';

export class HatchetApi implements ICredentialType {
  name = 'hatchetApi';
  displayName = 'Hatchet API';
  documentationUrl = 'https://docs.hatchet.run/home/authentication';
  properties: INodeProperties[] = [
    {
      displayName: 'API Token',
      name: 'apiToken',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      required: true,
      description: 'Bearer API token generated in Hatchet Settings -> API Tokens',
    },
    {
      displayName: 'Tenant ID',
      name: 'tenantId',
      type: 'string',
      default: '',
      required: true,
      placeholder: 'bb214807-246e-43a5-a25d-41761d1cff9e',
      description: 'UUID of the target Hatchet tenant',
    },
    {
      displayName: 'Base URL',
      name: 'baseUrl',
      type: 'string',
      default: DEFAULT_BASE_URL,
      required: true,
      placeholder: DEFAULT_BASE_URL,
      description: 'Hatchet API base URL (Hatchet Cloud default or self-hosted server origin)',
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: {
      headers: {
        Authorization: '=Bearer {{$credentials.apiToken}}',
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      baseURL: '={{$credentials.baseUrl}}',
      url: '=/api/v1/stable/tenants/{{$credentials.tenantId}}/events/keys',
      method: 'GET',
    },
  };
}
