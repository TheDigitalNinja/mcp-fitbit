import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  registerTool,
  CommonSchemas,
  handleFitbitApiCall,
  type CommonParams
} from './utils.js';

// Represents a single body fat entry from the Fitbit Time Series API
interface BodyFatTimeSeriesEntry {
  dateTime: string; // Date (and potentially time) of the entry
  value: string; // Body fat percentage as a string
}

// Represents the structure of the response from the Fitbit Time Series API for body fat
interface BodyFatTimeSeriesResponse {
  'body-fat': BodyFatTimeSeriesEntry[];
}

/**
 * Registers a single, parameterized Fitbit body fat tool with the MCP server.
 * @param server The McpServer instance.
 * @param getAccessTokenFn Function to retrieve the current access token.
 */
export function registerBodyFatTool(
  server: McpServer,
  getAccessTokenFn: () => Promise<string | null>
): void {
  type BodyFatParams = Pick<CommonParams, 'period'>;

  registerTool(server, {
    name: 'get_body_fat',
    description:
      "Get the raw JSON response for body fat entries from Fitbit for a specified period ending today. Requires a 'period' parameter such as '1d', '7d', '30d', '3m', '6m', '1y'",
    parametersSchema: {
      period: CommonSchemas.period,
    },
    handler: async ({ period }: BodyFatParams) => {
      const endpoint = `/body/fat/date/today/${period}.json`;

      return handleFitbitApiCall<BodyFatTimeSeriesResponse, BodyFatParams>(
        endpoint,
        { period },
        getAccessTokenFn,
        {
          successDataExtractor: (data) => data['body-fat'] || [],
          noDataMessage: `the period '${period}'`,
          errorContext: `period '${period}'`,
        }
      );
    },
  });
}
