import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerBodyFatTool } from './body-fat.js';
import * as utils from './utils.js';
import { CommonSchemas } from './utils.js';

// Mock the utils module (match patterns used in weight.test.ts)
vi.mock('./utils.js', async () => {
  const actualUtils = await vi.importActual('./utils.js');
  return {
    ...actualUtils,
    registerTool: vi.fn(),
    handleFitbitApiCall: vi.fn(),
  };
});

describe('Body Fat Tool', () => {
  let mockServer: McpServer;
  let mockGetAccessToken: ReturnType<typeof vi.fn>;
  let mockRegisterTool: ReturnType<typeof vi.fn>;
  let mockHandleFitbitApiCall: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockServer = {} as McpServer;
    mockGetAccessToken = vi.fn();
    mockRegisterTool = vi.mocked(utils.registerTool);
    mockHandleFitbitApiCall = vi.mocked(utils.handleFitbitApiCall);
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it('should register the get_body_fat tool with correct configuration', () => {
    registerBodyFatTool(mockServer, mockGetAccessToken);

    expect(mockRegisterTool).toHaveBeenCalledOnce();
    expect(mockRegisterTool).toHaveBeenCalledWith(mockServer, {
      name: 'get_body_fat',
      description:
        "Get the raw JSON response for body fat entries from Fitbit for a specified period ending today. Requires a 'period' parameter such as '1d', '7d', '30d', '3m', '6m', '1y'",
      parametersSchema: {
        period: CommonSchemas.period,
      },
      handler: expect.any(Function),
    });
  });

  it('should call handler with correct endpoint and parameters', async () => {
    const mockBodyFatData = { 'body-fat': [{ dateTime: '2024-05-25', value: '15.2' }] };
    const testParams = { period: '7d' };

    mockHandleFitbitApiCall.mockResolvedValue({
      content: [{ type: 'text', text: JSON.stringify(mockBodyFatData['body-fat']) }],
    });

    registerBodyFatTool(mockServer, mockGetAccessToken);

    const registeredToolConfig = mockRegisterTool.mock.calls[0][1];
    const handler = registeredToolConfig.handler;

    const result = await handler(testParams);

    expect(mockHandleFitbitApiCall).toHaveBeenCalledWith(
      `/body/fat/date/today/${testParams.period}.json`,
      testParams,
      mockGetAccessToken,
      {
        successDataExtractor: expect.any(Function),
        noDataMessage: `the period '${testParams.period}'`,
        errorContext: `period '${testParams.period}'`,
      }
    );

    expect(result).toEqual({
      content: [{ type: 'text', text: JSON.stringify(mockBodyFatData['body-fat']) }],
    });
  });

  it('should correctly extract data with successDataExtractor', async () => {
    const rawApiResponse = { 'body-fat': [{ dateTime: '2024-01-01', value: '14.9' }] };
    const testParams = { period: '1d' };

    let successDataExtractor: (data: any) => any = (data) => data;
    mockHandleFitbitApiCall.mockImplementation(async (_endpoint, _params, _tokenFn, opts) => {
      if (opts && typeof opts.successDataExtractor === 'function') {
        successDataExtractor = opts.successDataExtractor;
      }
      return {
        content: [
          { type: 'text', text: JSON.stringify(successDataExtractor(rawApiResponse)) },
        ],
      };
    });

    registerBodyFatTool(mockServer, mockGetAccessToken);
    const registeredToolConfig = mockRegisterTool.mock.calls[0][1];
    const handler = registeredToolConfig.handler;

    await handler(testParams);

    expect(successDataExtractor(rawApiResponse)).toEqual(rawApiResponse['body-fat']);
    expect(successDataExtractor({ 'some-other-key': [] })).toEqual([]);
  });
});
