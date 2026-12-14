import { createServer } from 'http';
import { Server } from 'socket.io';

const http_server  = new createServer();
const io            = new Server(http_server, {
    cors: {
        origin: process.env.NODE_EV === "production" ? false : ["http://localhost:5173"]
    }
})

// ----------------------------------------------- //

io.on('connection', socket => {
    console.log(`User ${socket.id} connected`)
    
    socket.on('message', data => {
        const user_message = `${socket.id.substring(0,5)}: ${data}`;
        console.log(user_message);
        io.emit('message', user_message);
    })
})

http_server.listen(3000, () => console.log(`listening on 3000`));