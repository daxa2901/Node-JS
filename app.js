require("dotenv").config()
const express = require('express');
const path = require('path');
const controller = require('./controllers/index');
const uploadMiddleware = require('./middlewares/upload');
const app = express();
const cors = require('cors');
const fs = require('fs');
const bodyParser = require('body-parser');

app.use(cors());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');



app.get('/',controller.index);
app.get('/create', controller.showForm);
app.get('/frame', controller.showFrame);
app.post('/create', uploadMiddleware,controller.createVideo.bind(controller));

app.listen(process.env.PORT, () => {
    console.log(`Server running on port ${process.env.PORT}`);
  });