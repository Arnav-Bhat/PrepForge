# Local privacy

PrepForge uses no account, advertising service or telemetry. Learner data is unencrypted in the browser profile. Browser extensions, scripts at the same origin and people with access to the profile can read it. Use a private device. Progress backups contain responses and notes, so treat exported files as sensitive. Audio export is separate.

Optional AI is disabled initially. [OpenAI Responses](https://developers.openai.com/api/reference/resources/responses/methods/create) uses a bearer key. [Anthropic Messages](https://platform.claude.com/docs/en/api/messages/create) uses an API key and version header. Both accept text here. Only a short test request or the selected prompt and response is sent after confirmation. No audio or full history is sent. Providers may charge for or retain data under their own terms. Invalid structured responses are rejected. Requests can be canceled and time out after 30 seconds.

Browser credentials are inherently exposed to client-side code. Prefer leaving this integration disabled. [OpenAI key guidance](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety) and [Anthropic browser restrictions](https://github.com/anthropics/anthropic-sdk-typescript) describe this risk. Session storage is the default when enabled. Persistent storage requires a separate choice. Settings clears both. Export schemas omit provider secrets. CLI credentials use environment variables. External service compatibility and charges were not tested.

Use a browser-local copy you trust. Timers, reservations and indexes are local learning controls and can be modified by the device owner.
