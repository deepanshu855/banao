import express from "express"
import morgan from "morgan"
import agentRouter from "./routes/agent.routes.js";

const app=express();

app.use(express.json());
app.use(express.urlencoded({extended: true}));
app.use(morgan(":method :status :response-time ms"))

app.get("/api/ai/health", (req, res)=>{
    res.status(200).json({
        message: "Ai healthy route"
    })
})

app.use("/api/ai", agentRouter)

export default app;