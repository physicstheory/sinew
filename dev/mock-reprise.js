// A stand-in for the Reprise backend so you can try the integration locally:
//   node dev/mock-reprise.js            (listens on :4010)
//   REPRISE_API_URL=http://localhost:4010 npm start
import http from 'node:http';

export function createMockReprise() {
  const received = [];
  const server = http.createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    let body = {}; try { body = JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch { /* ignore */ }
    const json = (s, o) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.method === 'POST' && req.url === '/auth/login') {
      return body.password === 'correct-horse' ? json(200, { token: 'mock-token-123', user: { email: body.email } }) : json(401, { message: 'Invalid credentials' });
    }
    if (req.headers.authorization !== 'Bearer mock-token-123') return json(401, { message: 'Unauthorized' });
    if (req.method === 'POST' && req.url === '/v1/workouts/import') { received.push(body); return json(201, { id: 'wk_' + received.length, imported: body.workouts?.length || 0 }); }
    if (req.method === 'GET' && req.url === '/v1/me') return json(200, { profile: { goal: 'Build strength', experience: 'Advanced', daysPerWeek: 5, units: 'imperial' } });
    json(404, { message: 'not found' });
  });
  return { server, received };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const { server } = createMockReprise();
  server.listen(4010, () => console.log('Mock Reprise on http://localhost:4010 (login password: correct-horse)'));
}
