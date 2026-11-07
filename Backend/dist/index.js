import { app } from "./app.js";
import { pool } from "./db.js";
const server = app.listen(Number(process.env.PORT || 3001), "127.0.0.1", () => console.log(`API: http://127.0.0.1:${process.env.PORT || 3001}`));
function stop() {
    server.close(() => {
        void pool.end().then(() => process.exit(0));
    });
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
