import { createApp } from "./app.js";
import { ensureIndexes } from "./db/mongo.js";

const port = Number(process.env.PORT ?? 4000);

await ensureIndexes();

createApp().listen(port, () => {
  console.log(`api listening on http://localhost:${port}`);
});
