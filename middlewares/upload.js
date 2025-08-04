const multer = require('multer');
const Helper = require('../helper/data');
const fs = require('fs');
const path = require('path');

const uploadMiddleware = (req, res, next) => {
//   function clearDirectory(dirPath) {
//         if (fs.existsSync(dirPath)) {
//             fs.readdirSync(dirPath).forEach(file => {
//                 const filePath = path.join(dirPath, file);
//                 if (fs.lstatSync(filePath).isFile()) {
//                     fs.unlinkSync(filePath);
//                 }
//             });
//         }
//     }

    Helper.clearDirectory('public/uploads/images');
    Helper.clearDirectory('public/uploads/videos');

    const storage = multer.diskStorage({
        destination: function (req, file, cb) {
            const ext = path.extname(file.originalname).toLowerCase();
            let uploadPath = '';

            if (['.jpg', '.jpeg', '.png', '.gif'].includes(ext)) {
                uploadPath = 'public/uploads/images';
            } else if (['.mp4', '.avi', '.mov', '.mkv'].includes(ext)) {
                uploadPath = 'public/uploads/videos';
            } else {
                return cb(new Error('Unsupported file type'), false);
            }

            Helper.createDirIfNotExists(uploadPath);
            cb(null, uploadPath);
        },
        filename: function (req, file, cb) {
            const ext = path.extname(file.originalname);
            cb(null, `${file.fieldname}${ext}`);
        }
    });

    const upload = multer({
        storage: storage,
        fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (
            ['.jpg', '.jpeg', '.png', '.gif', '.mp4', '.avi', '.mov', '.mkv'].includes(ext)
        ) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type'), false);
        }
        }
    }).fields([
        { name: 'start_image', maxCount: 1 },
        { name: 'end_image', maxCount: 1 },
        { name: 'video', maxCount: 1 }
    ]);

  upload(req, res, function (err) {
    if (err) return res.status(400).send(err.message);
    next();
  });
};

module.exports = uploadMiddleware;
