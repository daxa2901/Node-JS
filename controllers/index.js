const ejs = require('ejs');
const Helper = require('../helper/data');
const path = require('path');
const puppeteer = require('puppeteer');
const ffmpeg = require('fluent-ffmpeg');
const { execFileSync, spawn } = require('child_process');
const  fs  = require('fs');
const ffprobePath = require('ffprobe-static').path;
// ffmpeg.setFfmpegPath('C:/ffmpeg/bin/ffmpeg.exe'); 
const he = require('he');

class IndexController{
    fps = 30;

    async index(req,res) {
        try {
            const html = await ejs.renderFile(path.join(__dirname, '../views/video.ejs'), {videoPath : '/uploads/output/final_with_frame.mp4'});
            const finalHtml = await ejs.renderFile(path.join(__dirname, '../views/index.ejs'), {
            title: 'Index',
            body: html
            });
            res.type('html').send(finalHtml);
        } catch (error) {
            console.error('Error:', error);
            res.status(500).json({
                error: 'Internal server error',
                message: error.message
            });
        }
    }

    async showFrame(req,res) {
        try {
            const videoUrl = '/uploads/videos/video.mp4';
            const html = await ejs.renderFile(path.join(__dirname, '../views/frame.ejs'), {videoSrc : videoUrl});
            res.type('html').send(html);
        } catch (error) {
            console.error('Error:', error);
            res.status(500).json({
                error: 'Internal server error',
                message: error.message
            });
        }
    }

    async showForm(req,res) {
        try {
            const html = await ejs.renderFile(path.join(__dirname, '../views/form.ejs'),{ defaultHtml: '<h2> Hello </h2>' });
            const finalHtml = await ejs.renderFile(path.join(__dirname, '../views/index.ejs'), {
            title: 'Index',
            body: html
            });
            res.type('html').send(finalHtml);
        } catch (error) {
            console.error('Error:', error);
            res.status(500).json({
                error: 'Internal server error',
                message: error.message
            });
        }
    }

    async createVideo(req,res){
        try {
            const { start_image, video, end_image } = req.files;
            
            const image1Path = start_image?.[0]?.path;
            const videoPath = video?.[0]?.path;
            const image2Path = end_image?.[0]?.path;
            
            const frameHtml = req.body.htmlCode
            const parsedHtml = he.decode(frameHtml);
            const finalHtmlPath = path.join(__dirname, '../views/frame.ejs');
            fs.writeFileSync(finalHtmlPath, parsedHtml);

            const tempFolderPath = path.join(__dirname, '../public/temp')
            const outputFolderPath = path.join(__dirname, '../public/uploads/output')
            Helper.createDirIfNotExists(tempFolderPath);
            Helper.createDirIfNotExists(outputFolderPath);
            Helper.clearDirectory(tempFolderPath);
            Helper.clearDirectory(outputFolderPath);

            // Record frame HTML to create frame video
            await this.recordFrameHTML()
            
            const frameVideo = path.join(tempFolderPath, 'frame_video.mp4');
            
            // Collect all input files
            const allInputs = [];
            if (image1Path) allInputs.push(image1Path);
            allInputs.push(frameVideo);
            if (image2Path) allInputs.push(image2Path);
            
            // Find maximum dimensions from all inputs
            const { maxWidth, maxHeight } = await Helper.findMaxDimensions(allInputs);
            
            // Process each input with padding
            const processedVideos = [];
            let commands = [];
            
            if (image1Path) {
                const image1Video = path.join(tempFolderPath, 'image1_video.mp4');
                commands.push(
                    this.scaleAndPadMedia(image1Path, image1Video, maxWidth, maxHeight, true, 2)
                );
                processedVideos.push(image1Video);
            }
            
            const mainVideo = path.join(tempFolderPath, 'resized_video.mp4');
            commands.push(
                this.scaleAndPadMedia(frameVideo, mainVideo, maxWidth, maxHeight, false)
            );
            processedVideos.push(mainVideo);
            
            if (image2Path) {
                const image2Video = path.join(tempFolderPath, 'image2_video.mp4');
                commands.push(
                    this.scaleAndPadMedia(image2Path, image2Video, maxWidth, maxHeight, true, 2)
                );
                processedVideos.push(image2Video);
            }
            
            await Promise.all(commands);
            
            // Convert MP4s to TS format for concat
            const tsFiles = [];
            for (let i = 0; i < processedVideos.length; i++) {
                const tsPath = path.join(tempFolderPath, `part${i}.ts`);
                await new Promise((resolve, reject) => {
                    ffmpeg(processedVideos[i])
                    .outputOptions('-c', 'copy')
                    .outputOptions('-bsf:v', 'h264_mp4toannexb')
                    .format('mpegts')
                    .output(tsPath)
                    .on('end', resolve)
                    .on('error', reject)
                    .run();
                });
                tsFiles.push(tsPath);
            }

            // Concatenate TS files
            const outputFinal = path.join(outputFolderPath, 'final_with_frame.mp4');
            await new Promise((resolve, reject) => {
                ffmpeg()
                .input(`concat:${tsFiles.join('|')}`)
                .outputOptions('-c','copy')
                .format('mp4')
                .output(outputFinal)
                .on('end', resolve)
                .on('error', reject)
                .run();
            });

            console.log(`Final video created with dimensions: ${maxWidth}x${maxHeight}`);
            res.redirect('/');
        } catch (error) {
            console.error('Error:', error);
            res.status(500).json({
                error: 'Internal server error',
                message: error.message
            });
        }
    }
    
    async getVideoDuration(videoPath) {
        const output = execFileSync(ffprobePath, [
            '-v', 'error',
            '-show_entries', 'format=duration',
            '-of', 'default=noprint_wrappers=1:nokey=1',
            videoPath
        ]);
        return parseFloat(output.toString());
    }

    async recordFrameHTML() {
        const browser = await puppeteer.launch({ 
            headless: true,
            // executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/usr/bin/chromium-browser',
            args: [
                '--autoplay-policy=no-user-gesture-required',
                '--disable-web-security',
                '--disable-features=VizDisplayCompositor',
                '--allow-running-insecure-content',
                '--disable-blink-features=AutomationControlled',
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--single-process',
            ]
        });
        
        try {
            const page = await browser.newPage();
            
            await page.setViewport({ width: 1280, height: 720 });
            
            const baseUrl = process.env.BASE_URL || `http://localhost:${process.env.PORT}`;
            await page.goto(`${baseUrl}/frame`, { 
                waitUntil: 'domcontentloaded',
                timeout: 30000 
            });

            await page.waitForSelector('#video', { timeout: 10000 });
            
            const videoInfo = await page.evaluate(async () => {
                const video = document.getElementById('video');
                if (!video) throw new Error('Video element not found');
                
                video.muted = true;
                video.playsInline = true;
                video.controls = false;
                video.preload = 'auto';
                video.currentTime = 0;
                video.playbackRate = 1.0;
                
                video.load();
                
                await new Promise((resolve, reject) => {
                    const timeout = setTimeout(() => {
                        reject(new Error('Video loading timeout'));
                    }, 20000);
                    
                    const cleanup = () => {
                        clearTimeout(timeout);
                        video.removeEventListener('loadedmetadata', onLoaded);
                        video.removeEventListener('error', onError);
                    };
                    
                    const onLoaded = () => {
                        cleanup();
                        resolve();
                    };
                    
                    const onError = (e) => {
                        cleanup();
                        reject(new Error(`Video error: ${e.message || 'Unknown error'}`));
                    };
                    
                    if (video.readyState >= 1) {
                        cleanup();
                        resolve();
                    } else {
                        video.addEventListener('loadedmetadata', onLoaded);
                        video.addEventListener('error', onError);
                    }
                });
                
                return {
                    duration: video.duration,
                    readyState: video.readyState,
                    videoWidth: video.videoWidth,
                    videoHeight: video.videoHeight
                };
            });

            console.log('Video info:', videoInfo);
            const durationInSeconds = videoInfo.duration;
            
            const screenshotFolder = path.join(__dirname, '../public/frames');
            
            if (fs.existsSync(screenshotFolder)) {
                fs.rmSync(screenshotFolder, { recursive: true, force: true });
            }
            fs.mkdirSync(screenshotFolder, { recursive: true });
            
            const element = await page.$('.birthday-card');
            if (!element) {
                throw new Error('Birthday card element not found');
            }
            await this.recordSynchronizedFrames(page, element, screenshotFolder, durationInSeconds);
            await browser.close();
            
            const tempOutputPath = path.join(__dirname, '../public/temp/frame_video_' + Date.now() + '.mp4');
            const finalOutputPath = path.join(__dirname, '../public/temp/frame_video.mp4');
            
            await this.createVideoFromFrames(screenshotFolder, tempOutputPath);
            await this.mergeWithAudio(tempOutputPath, path.join(__dirname, '../public/uploads/videos/video.mp4'), finalOutputPath);
            
            fs.rmSync(screenshotFolder, { recursive: true, force: true });
            
            return this;
            
        } catch (error) {
            console.error('Error in recordFrameHTML:', error);
            throw error;
        } finally {
            await browser.close();
        }
    }

    // Scale and pad video/image to target dimensions with white background
    async scaleAndPadMedia(inputPath, outputPath, targetWidth, targetHeight, isImage = false, duration = 2) {
        return new Promise((resolve, reject) => {
            
            const command = ffmpeg(inputPath);
            
            if (isImage) {
                command
                    .inputOptions(['-loop', '1', '-t', duration.toString()])
                    .inputOptions(['-r', '25']);
            }
            
            const scaleFilter = `scale='min(${targetWidth},iw*${targetHeight}/ih)':'min(${targetHeight},ih*${targetWidth}/iw)'`;
            const padFilter = `pad=${targetWidth}:${targetHeight}:(${targetWidth}-iw)/2:(${targetHeight}-ih)/2:white`;
            
            command
                .videoFilters([scaleFilter, padFilter])
                .outputOptions([
                    '-pix_fmt', 'yuv420p',
                    '-r', '25',
                    '-c:v', 'libx264',
                    '-crf', '23'
                ])
                .output(outputPath)
                .on('end', () => {
                    console.log(`Successfully processed: ${outputPath}`);
                    resolve();
                })
                .on('error', (err) => {
                    console.error(`FFmpeg error for ${inputPath}:`, err.message);
                    reject(err);
                })
                .run();
        });
    }

    async recordSynchronizedFrames(page, element, screenshotFolder, duration) {
        const totalFrames = Math.ceil(duration * this.fps);
        
        await page.evaluate(() => {
            const video = document.getElementById('video');
            video.currentTime = 0;
            return video.play();
        });
        
        await new Promise(async (resolve, reject) => {
            for (let i = 0; i < totalFrames; i++) {
                 const time = i / this.fps;
                 await page.evaluate((time) => {
                    return new Promise(resolve => {
                        const video = document.querySelector('video');
                        video.pause();
                        video.currentTime = time;
                        video.onseeked = () => resolve();
                    });
                }, time);
                const fileName = path.join(screenshotFolder, `frame_${String(i).padStart(4, '0')}.png`);
                await element.screenshot({ path: fileName });
                console.log(`Captured frame ${i + 1}/${totalFrames}`);
            }
            resolve();
        });
    }

    async createVideoFromFrames(frameDir, outputPath) {
        return new Promise((resolve, reject) => {
            ffmpeg()
            .input(path.join(frameDir, 'frame_%04d.png'))
            .inputOptions('-framerate', String(this.fps))
            .outputOptions('-pix_fmt', 'yuv420p')
            .save(outputPath)
            .on('end', () => resolve(outputPath))
            .on('error', reject);
        });
    }

    async mergeWithAudio(videoPath, audioSource, outputPath = 'output/final.mp4') {
        await this.hasAudioStream(audioSource)
        .then(hasAudio => {
            if (hasAudio) {
                return new Promise((resolve, reject) => {
                    ffmpeg()
                    .input(videoPath)
                    .input(audioSource)
                    .outputOptions('-map','0:v')
                    .outputOptions('-map','1:a')
                    .outputOptions('-c:v','libx264')
                    .outputOptions('-shortest')
                    .save(outputPath)
                    .on('end', () => resolve(outputPath))
                    .on('error', reject);
                });
            } else {
                return new Promise((resolve, reject) => {
                    ffmpeg()
                    .input(videoPath)
                    .noAudio()                         
                    .outputOptions('-c:v', 'copy')
                    .save(outputPath)
                    .on('end', () => resolve())
                    .on('error', reject);
                    });
                }
        })
        .catch(err => console.error('ffprobe error:', err));
    }
    
    async hasAudioStream(filePath) {
        return new Promise((resolve, reject) => {
            ffmpeg.ffprobe(filePath, (err, metadata) => {
                if (err) return reject(err);

                const hasAudio = metadata.streams.some(
                    stream => stream.codec_type === 'audio'
                );

                resolve(hasAudio);
            });
        });
    }
}

module.exports = new IndexController();