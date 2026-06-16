import { createApp } from "./app.js";
import { createAppContext, loadConfig } from "./context.js";

const config = loadConfig();
const ctx = await createAppContext(config);
const app = createApp(ctx);

app.listen(config.port, () => {
  console.log(`doc2video-api listening on :${config.port}`);
});
