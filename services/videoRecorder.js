const puppeteer = require('puppeteer');
// const { PuppeteerScreenRecorder } = require('puppeteer-screen-recorder');
const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs');

class videoRecorder {
  async recordFrameHTML() {
        
        try {
            console.log('Starting screen recording this...');
            
            // Record the birthday card element
            const tempRecordingPath = path.join(__dirname, '../public/temp/screen_recording_temp.mp4');
            const finalOutputPath = path.join(__dirname, '../public/temp/frame_video.mp4');
            const originalVideoPath = path.join(__dirname, '../public/uploads/videos/video.mp4');
            
            // Ensure temp directory exists
            const tempDir = path.dirname(tempRecordingPath);
            if (!fs.existsSync(tempDir)) {
                fs.mkdirSync(tempDir, { recursive: true });
            }
            
            // Capture the element with screen recording
            await this.captureElementWithScreenRecorder(
                'http://localhost:3000/frame',
                '.birthday-card',
                tempRecordingPath,
                {
                    fps: 30,
                    quality: 'high',
                    aspectRatio: '16:9'
                }
            );
            
            // Merge with original audio
            await this.mergeWithOriginalAudio(
                tempRecordingPath,
                originalVideoPath,
                finalOutputPath
            );
            
            // Cleanup temp file
            if (fs.existsSync(tempRecordingPath)) {
                fs.unlinkSync(tempRecordingPath);
            }
            
            console.log('Screen recording completed successfully');
            return finalOutputPath;
            
        } catch (error) {
            console.error('Error in recordFrameHTML:', error);
            throw error;
        }
    }

    // Method 2: Using Puppeteer Screen Recorder (Complete Implementation)
    async captureElementWithScreenRecorder(pageUrl, elementSelector, outputPath, options = {}) {
        let browser, page, recorder;
        
        const defaultOptions = {
            fps: 30,
            quality: 'high', // 'low', 'medium', 'high'
            recordAudio: false, // We'll merge audio separately
            aspectRatio: '16:9',
            ...options
        };
        
        try {
            // Launch browser with specific settings for recording
            browser = await puppeteer.launch({
                headless: false, // Must be false for screen recording
                args: [
                    '--autoplay-policy=no-user-gesture-required',
                    '--disable-web-security',
                    '--disable-features=VizDisplayCompositor',
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--allow-running-insecure-content',
                    '--disable-blink-features=AutomationControlled'
                ],
                defaultViewport: null // Let us set custom viewport
            });
            
            page = await browser.newPage();
            
            // Set initial viewport
            await page.setViewport({ width: 1280, height: 720 });
            
            console.log('Navigating to page...');
            await page.goto(pageUrl, { 
                waitUntil: 'domcontentloaded',
                timeout: 30000 
            });
            
            // Wait for video and target element
            await page.waitForSelector('video', { timeout: 10000 });
            await page.waitForSelector(elementSelector, { timeout: 10000 });
            
            console.log('Elements loaded, preparing video...');
            
            // Get video duration and element dimensions
            const { videoDuration, elementBox } = await page.evaluate((selector) => {
                const video = document.querySelector('video');
                const element = document.querySelector(selector);
                
                // Setup video
                video.muted = true;
                video.currentTime = 0;
                video.preload = 'auto';
                
                return new Promise((resolve, reject) => {
                    const timeout = setTimeout(() => {
                        reject(new Error('Video metadata loading timeout'));
                    }, 20000);
                    
                    const onLoaded = () => {
                        clearTimeout(timeout);
                        const rect = element.getBoundingClientRect();
                        resolve({
                            videoDuration: video.duration,
                            elementBox: {
                                x: rect.x,
                                y: rect.y,
                                width: rect.width,
                                height: rect.height
                            }
                        });
                    };
                    
                    if (video.readyState >= 1) {
                        onLoaded();
                    } else {
                        video.addEventListener('loadedmetadata', onLoaded);
                    }
                });
            }, elementSelector);
            
            console.log(`Video duration: ${videoDuration} seconds`);
            console.log('Element box:', elementBox);
            
            // Adjust viewport to focus on element
            const padding = 20; // Add some padding around element
            const recordWidth = Math.max(800, Math.ceil(elementBox.width + padding * 2));
            const recordHeight = Math.max(600, Math.ceil(elementBox.height + padding * 2));
            
            await page.setViewport({
                width: recordWidth,
                height: recordHeight
            });
            
            // Position element optimally in viewport
            await page.evaluate((selector, box, padding) => {
                const element = document.querySelector(selector);
                
                // Create a container to center the element
                const container = document.createElement('div');
                container.style.position = 'fixed';
                container.style.top = '0';
                container.style.left = '0';
                container.style.width = '100vw';
                container.style.height = '100vh';
                container.style.display = 'flex';
                container.style.alignItems = 'center';
                container.style.justifyContent = 'center';
                container.style.zIndex = '9999';
                container.style.background = 'transparent';
                
                // Move element to container
                const parent = element.parentNode;
                parent.style.position = 'relative';
                
                // Ensure element is visible and positioned well
                element.style.position = 'relative';
                element.style.zIndex = '10000';
                element.style.margin = `${padding}px`;
                
            }, elementSelector, elementBox, padding);
            
            // Setup screen recorder with options
            const recorderOptions = {
                fps: defaultOptions.fps,
                aspectRatio: defaultOptions.aspectRatio,
                recordDurationLimit: Math.ceil(videoDuration + 2), // Add buffer
                autopad: {
                    color: 'black' // Pad with black if needed
                }
            };
            
            // Configure quality settings
            if (defaultOptions.quality === 'high') {
                recorderOptions.videoCrf = 18;
                recorderOptions.videoCodec = 'libx264';
                recorderOptions.videoPreset = 'medium';
            } else if (defaultOptions.quality === 'medium') {
                recorderOptions.videoCrf = 23;
                recorderOptions.videoPreset = 'fast';
            } else {
                recorderOptions.videoCrf = 28;
                recorderOptions.videoPreset = 'ultrafast';
            }
            
            recorder = new PuppeteerScreenRecorder(page, recorderOptions);
            
            console.log('Starting screen recording...');
            
            // Start recording
            const tempRecordingPath = outputPath.replace('.mp4', '_temp_recording.mp4');
            await recorder.start(tempRecordingPath);
            
            // Wait a moment for recording to stabilize
            await page.waitForTimeout(500);
            
            // Start video playback
            console.log('Starting video playback...');
            await page.evaluate(() => {
                const video = document.querySelector('video');
                return video.play();
            });
            
            // Monitor video playback and wait for completion
            await this.waitForVideoCompletion(page, videoDuration);
            
            // Stop recording
            console.log('Stopping recording...');
            await recorder.stop();
            
            // Post-process the recording
            await this.processRecording(tempRecordingPath, outputPath, videoDuration, defaultOptions);
            
            // Cleanup temp file
            if (fs.existsSync(tempRecordingPath)) {
                fs.unlinkSync(tempRecordingPath);
            }
            
            console.log('Screen recording completed:', outputPath);
            return outputPath;
            
        } catch (error) {
            console.error('Error in screen recording:', error);
            throw error;
        } finally {
            // Cleanup
            if (recorder) {
                try {
                    await recorder.stop();
                } catch (e) {
                    console.warn('Error stopping recorder:', e.message);
                }
            }
            if (page && !page.isClosed()) {
                await page.close();
            }
            if (browser && browser.isConnected()) {
                await browser.close();
            }
        }
    }
    
    async waitForVideoCompletion(page, expectedDuration) {
        return new Promise((resolve) => {
            let checkCount = 0;
            const maxChecks = Math.ceil(expectedDuration * 2); // Safety limit
            
            const checkVideoStatus = async () => {
                try {
                    const videoStatus = await page.evaluate(() => {
                        const video = document.querySelector('video');
                        return {
                            currentTime: video.currentTime,
                            duration: video.duration,
                            ended: video.ended,
                            paused: video.paused,
                            readyState: video.readyState
                        };
                    });
                    
                    console.log(`Video progress: ${videoStatus.currentTime.toFixed(1)}s / ${videoStatus.duration.toFixed(1)}s`);
                    
                    // Check if video ended or reached expected duration
                    if (videoStatus.ended || 
                        videoStatus.currentTime >= expectedDuration - 0.5 ||
                        checkCount >= maxChecks) {
                        
                        console.log('Video playback completed');
                        resolve();
                        return;
                    }
                    
                    checkCount++;
                    setTimeout(checkVideoStatus, 1000); // Check every second
                    
                } catch (error) {
                    console.error('Error checking video status:', error);
                    resolve(); // Resolve anyway to prevent hanging
                }
            };
            
            checkVideoStatus();
        });
    }
    
    async processRecording(inputPath, outputPath, duration, options) {
        console.log('Processing recording...');
        
        return new Promise((resolve, reject) => {
            let ffmpegCommand = ffmpeg(inputPath);
            
            // Trim to exact duration
            ffmpegCommand = ffmpegCommand
                .setStartTime(0)
                .setDuration(duration);
            
            // Apply quality settings
            if (options.quality === 'high') {
                ffmpegCommand = ffmpegCommand
                    .videoBitrate('2000k')
                    .outputOptions('-crf 18')
                    .outputOptions('-preset medium');
            } else if (options.quality === 'medium') {
                ffmpegCommand = ffmpegCommand
                    .videoBitrate('1000k')
                    .outputOptions('-crf 23')
                    .outputOptions('-preset fast');
            } else {
                ffmpegCommand = ffmpegCommand
                    .videoBitrate('500k')
                    .outputOptions('-crf 28')
                    .outputOptions('-preset ultrafast');
            }
            
            // Ensure proper format
            ffmpegCommand
                .outputOptions('-pix_fmt yuv420p')
                .outputOptions('-movflags +faststart') // Web optimization
                .save(outputPath)
                .on('progress', (progress) => {
                    if (progress.percent) {
                        console.log(`Processing: ${Math.round(progress.percent)}%`);
                    }
                })
                .on('end', () => {
                    console.log('Recording processing completed');
                    resolve(outputPath);
                })
                .on('error', (error) => {
                    console.error('Processing error:', error);
                    reject(error);
                });
        });
    }
    
    // Method to merge with original video audio
    async mergeWithOriginalAudio(recordingPath, originalVideoPath, outputPath) {
        console.log('Merging with original audio...');
        
        return new Promise((resolve, reject) => {
            ffmpeg()
                .input(recordingPath)    // Screen recording (video only)
                .input(originalVideoPath) // Original video (for audio)
                .outputOptions([
                    '-map 0:v',          // Video from screen recording
                    '-map 1:a',          // Audio from original video
                    '-c:v copy',         // Copy video stream
                    '-c:a aac',          // Encode audio as AAC
                    '-shortest'          // Stop when shortest stream ends
                ])
                .save(outputPath)
                .on('progress', (progress) => {
                    if (progress.percent) {
                        console.log(`Audio merge: ${Math.round(progress.percent)}%`);
                    }
                })
                .on('end', () => {
                    console.log('Audio merge completed');
                    resolve(outputPath);
                })
                .on('error', (error) => {
                    console.error('Audio merge error:', error);
                    reject(error);
                });
        });
    }
}

module.exports = new videoRecorder()