# SmartEdu Backend v2 - Secure Version

This backend is configured to allow CORS requests only from: https://smartedutools.org by default.
You can override this by setting environment variable `ALLOWED_ORIGIN`.

## Deploy steps (Render)

1. Create a new Web Service on Render (or Vercel/Railway) with Node.js.
2. Set environment variables:
   - OPENAI_API_KEY = <your OpenAI API key>
   - ALLOWED_ORIGIN = https://smartedutools.org  (optional, default is set)
3. Deploy. Health check: `GET /health`
4. Use `/generate-quiz` (POST) with JSON { topic, num_questions }
5. Use `/generate-certificate` (POST) with JSON { name, course, date }
6. View usage: `GET /usage`

Security: keep OPENAI_API_KEY private and do not expose it on the client.
