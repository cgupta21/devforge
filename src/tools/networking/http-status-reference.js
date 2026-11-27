/**
 * HTTP Status Reference Tool
 * Complete, searchable encyclopedia of standard IETF RFC 9110 HTTP status codes
 * across 1xx, 2xx, 3xx, 4xx, and 5xx series with meanings, scenarios, and specifications.
 */

export const HTTP_STATUS_DATABASE = [
  // 1xx Informational
  {
    code: 100,
    phrase: 'Continue',
    category: 'Informational',
    meaning: 'Client should proceed with the request body.',
    spec: 'RFC 9110 §15.2.1',
  },
  {
    code: 101,
    phrase: 'Switching Protocols',
    category: 'Informational',
    meaning: 'Server acknowledges client upgrade request (e.g. to WebSocket).',
    spec: 'RFC 9110 §15.2.2',
  },
  {
    code: 103,
    phrase: 'Early Hints',
    category: 'Informational',
    meaning: 'Pre-send headers while server prepares response.',
    spec: 'RFC 8297',
  },

  // 2xx Success
  {
    code: 200,
    phrase: 'OK',
    category: 'Success',
    meaning: 'Standard successful HTTP request.',
    spec: 'RFC 9110 §15.3.1',
  },
  {
    code: 201,
    phrase: 'Created',
    category: 'Success',
    meaning: 'Request succeeded and a new resource was created.',
    spec: 'RFC 9110 §15.3.2',
  },
  {
    code: 202,
    phrase: 'Accepted',
    category: 'Success',
    meaning: 'Request accepted for background asynchronous processing.',
    spec: 'RFC 9110 §15.3.3',
  },
  {
    code: 204,
    phrase: 'No Content',
    category: 'Success',
    meaning: 'Request succeeded with no response body payload.',
    spec: 'RFC 9110 §15.3.5',
  },
  {
    code: 206,
    phrase: 'Partial Content',
    category: 'Success',
    meaning: 'Delivering byte-range of resource requested via Range header.',
    spec: 'RFC 9110 §15.3.7',
  },

  // 3xx Redirection
  {
    code: 301,
    phrase: 'Moved Permanently',
    category: 'Redirection',
    meaning: 'Target resource assigned a new permanent URI.',
    spec: 'RFC 9110 §15.4.2',
  },
  {
    code: 302,
    phrase: 'Found',
    category: 'Redirection',
    meaning: 'Target resource resides temporarily under a different URI.',
    spec: 'RFC 9110 §15.4.3',
  },
  {
    code: 304,
    phrase: 'Not Modified',
    category: 'Redirection',
    meaning: 'Client cache is still fresh and can be reused.',
    spec: 'RFC 9110 §15.4.5',
  },
  {
    code: 307,
    phrase: 'Temporary Redirect',
    category: 'Redirection',
    meaning: 'Redirect with guaranteed preservation of HTTP method.',
    spec: 'RFC 9110 §15.4.8',
  },
  {
    code: 308,
    phrase: 'Permanent Redirect',
    category: 'Redirection',
    meaning: 'Permanent redirect with guaranteed HTTP method preservation.',
    spec: 'RFC 9110 §15.4.9',
  },

  // 4xx Client Errors
  {
    code: 400,
    phrase: 'Bad Request',
    category: 'Client Error',
    meaning: 'Malformed request syntax or invalid parameters.',
    spec: 'RFC 9110 §15.5.1',
  },
  {
    code: 401,
    phrase: 'Unauthorized',
    category: 'Client Error',
    meaning: 'Authentication is required and has failed or not been provided.',
    spec: 'RFC 9110 §15.5.2',
  },
  {
    code: 403,
    phrase: 'Forbidden',
    category: 'Client Error',
    meaning: 'Server understood request but refuses authorization.',
    spec: 'RFC 9110 §15.5.4',
  },
  {
    code: 404,
    phrase: 'Not Found',
    category: 'Client Error',
    meaning: 'Server cannot find target requested resource.',
    spec: 'RFC 9110 §15.5.5',
  },
  {
    code: 405,
    phrase: 'Method Not Allowed',
    category: 'Client Error',
    meaning: 'HTTP method not supported for target resource.',
    spec: 'RFC 9110 §15.5.6',
  },
  {
    code: 408,
    phrase: 'Request Timeout',
    category: 'Client Error',
    meaning: 'Client did not produce request within server timeout limit.',
    spec: 'RFC 9110 §15.5.9',
  },
  {
    code: 409,
    phrase: 'Conflict',
    category: 'Client Error',
    meaning: 'Request conflicts with current state of the resource.',
    spec: 'RFC 9110 §15.5.10',
  },
  {
    code: 410,
    phrase: 'Gone',
    category: 'Client Error',
    meaning: 'Resource permanently deleted with no forwarding address.',
    spec: 'RFC 9110 §15.5.11',
  },
  {
    code: 413,
    phrase: 'Content Too Large',
    category: 'Client Error',
    meaning: 'Payload exceeds server capacity or configured limits.',
    spec: 'RFC 9110 §15.5.14',
  },
  {
    code: 415,
    phrase: 'Unsupported Media Type',
    category: 'Client Error',
    meaning: 'Payload format not accepted by endpoint.',
    spec: 'RFC 9110 §15.5.16',
  },
  {
    code: 422,
    phrase: 'Unprocessable Content',
    category: 'Client Error',
    meaning: 'Well-formed payload contains semantic errors.',
    spec: 'RFC 9110 §15.5.21',
  },
  {
    code: 429,
    phrase: 'Too Many Requests',
    category: 'Client Error',
    meaning: 'Rate limit exceeded by client.',
    spec: 'RFC 6585',
  },

  // 5xx Server Errors
  {
    code: 500,
    phrase: 'Internal Server Error',
    category: 'Server Error',
    meaning: 'Unexpected condition encountered by server.',
    spec: 'RFC 9110 §15.6.1',
  },
  {
    code: 501,
    phrase: 'Not Implemented',
    category: 'Server Error',
    meaning:
      'Server does not support functionality required to fulfill request.',
    spec: 'RFC 9110 §15.6.2',
  },
  {
    code: 502,
    phrase: 'Bad Gateway',
    category: 'Server Error',
    meaning: 'Invalid upstream response received by gateway/proxy.',
    spec: 'RFC 9110 §15.6.3',
  },
  {
    code: 503,
    phrase: 'Service Unavailable',
    category: 'Server Error',
    meaning: 'Server currently overloaded or undergoing maintenance.',
    spec: 'RFC 9110 §15.6.4',
  },
  {
    code: 504,
    phrase: 'Gateway Timeout',
    category: 'Server Error',
    meaning: 'Upstream server failed to respond in timely manner.',
    spec: 'RFC 9110 §15.6.5',
  },
];

export const httpStatusTool = {
  id: 'http-status-reference',
  name: 'HTTP Status Reference',
  category: 'Networking',
  symbol: '📋🌐',
  desc: 'Search authoritative IETF HTTP response status codes with explanations, categories, and RFC references.',
  actions: ['Search Reference'],
  example: '404',
  options: [
    {
      id: 'category',
      label: 'Filter Category',
      type: 'select',
      choices: [
        'All Categories',
        '1xx Informational',
        '2xx Success',
        '3xx Redirection',
        '4xx Client Error',
        '5xx Server Error',
      ],
      default: 'All Categories',
    },
  ],
  run: (input, action = 'Search Reference', options = {}) => {
    let query = (input || '').trim().toLowerCase();
    const catFilter = options.category || 'All Categories';

    let matches = HTTP_STATUS_DATABASE.filter((item) => {
      if (catFilter !== 'All Categories') {
        const prefix = catFilter.slice(0, 1);
        if (!String(item.code).startsWith(prefix)) return false;
      }
      if (!query) return true;
      return (
        String(item.code).includes(query) ||
        item.phrase.toLowerCase().includes(query) ||
        item.meaning.toLowerCase().includes(query)
      );
    });

    if (matches.length === 0) {
      return `No HTTP status codes found matching "${input}".`;
    }

    return JSON.stringify(matches, null, 2);
  },
};
