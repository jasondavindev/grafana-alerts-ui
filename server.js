import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const baseRouter = express.Router();
const port = Number(process.env.PORT || 3000);

const events = [];

app.use(express.json({ limit: '1mb' }));

baseRouter.get('/grafana/webhooks', (req, res) => {
  return res.json(events);
})

baseRouter.post('/grafana/webhook', (req, res) => {
  if (!req.body || !Array.isArray(req.body.alerts)) {
    return res.status(400).json({ error: 'Invalid Grafana webhook payload' });
  }
  console.log('Grafana webhook:', JSON.stringify(req.body));
  events.push(req.body)
  res.sendStatus(204);
});

app.use('/alerts', baseRouter);
app.use('/alerts', express.static(path.join(path.dirname(fileURLToPath(import.meta.url)), 'public')));
app.get('/healthz', (req, res) => res.status(200).send('ok'));

app.listen(port, '0.0.0.0', () => {
  console.log(`Listening for Grafana webhooks on port ${port}`);
});
