import express from 'express';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename    = fileURLToPath(import.meta.url);
const __dirname     = path.dirname(__filename);

const PORT  = process.env.PORT || 3000;
const app   = express();

app.use(express.static(path.join(__dirname, "../../client/dist")))

const express_server = app.listen(PORT, () => {
    console.log(`Astrum Redux -- 0.1`);
});

const io = new Server(express_server, {
    cors: {
        origin: process.env.NODE_ENV === "production" ? false : ["http://localhost:5173"]
    }
});

// ----------------------------------------------- //

io.on('connection', socket => {
    console.log(`User ${socket.id} connected`)
    
    socket.on('message', data => {
        const user_message = `${socket.id.substring(0,5)}: ${data}`;
        console.log(user_message);
        io.emit('message', user_message);
    })
})

