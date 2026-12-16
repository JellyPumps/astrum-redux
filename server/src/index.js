import express from 'express';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';
import { register_campaign_handlers } from './campaigns.js';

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

    register_campaign_handlers(io, socket);

    socket.on('message', data => {
        console.log(data);
        io.emit('message', data);
    })

    socket.on('disconnect', () => {
        console.log(`User ${socket.id} disconnected`);
    });

    socket.on('activity', () => {
        socket.broadcast.emit('activity');
    });
})

