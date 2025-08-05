const path = require('path');
const ffmpeg = require('fluent-ffmpeg');
const fs = require('fs');
class Helper{
    async clearDirectory(dirPath) {
        if (fs.existsSync(dirPath)) {
            fs.readdirSync(dirPath).forEach(file => {
                const filePath = path.join(dirPath, file);
                if (fs.lstatSync(filePath).isFile()) {
                    fs.unlinkSync(filePath);
                }
            });
        }
    }

    async createDirIfNotExists(dir) {
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }

    async getMediaDimensions(filePath) {
        return new Promise((resolve, reject) => {
            ffmpeg.ffprobe(filePath, (err, metadata) => {
                if (err) return reject(err);
                
                const videoStream = metadata.streams.find(stream => stream.codec_type === 'video');
                if (!videoStream) return reject(new Error('No video stream found'));
                
                resolve({
                    width: videoStream.width,
                    height: videoStream.height,
                    duration: videoStream.duration || 0,
                    path: filePath
                });
            });
        });
    }

    async findMaxDimensions(inputs) {
        const dimensions = [];
        
        for (const inputPath of inputs) {
            try {
                const dim = await this.getMediaDimensions(inputPath);
                dimensions.push(dim);
            } catch (error) {
                console.error(`Error getting dimensions for ${inputPath}:`, error);
            }
        }
        
        const maxWidth = Math.max(...dimensions.map(d => d.width));
        const maxHeight = Math.max(...dimensions.map(d => d.height));
        
        return { maxWidth, maxHeight, dimensions };
    }
}

module.exports = new Helper();