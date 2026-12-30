# Alerts Panel

A small dashboard for Grafana webhooks. Events are kept in memory.

```sh
docker build -t alerts-panel .
docker run --rm -p 8080:8080 alerts-panel
```

Open `http://localhost:8080/alerts/`.

Screenshots from the running app:

![Alert list](docs/screenshots/alerts-list.png)

![Alert details](docs/screenshots/alert-detail.png)
