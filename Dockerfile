FROM node:22-slim

RUN apt-get update && apt-get install -y \
    ca-certificates \
    fonts-liberation \
    libnss3 \
    libatk-bridge2.0-0 \
    libdrm2 \
    libxcomposite1 \
    libxdamage1 \
    libxrandr2 \
    libgbm1 \
    libxtst6 \
    libxss1 \
    libgconf-2-4 \
    libxext6 \
    libxfixes3 \
    libxi6 \
    libglib2.0-0 \
    libgtk-3-0 \
    libgdk-pixbuf2.0-0 \
    libasound2 \
    libpangocairo-1.0-0 \
    libatk1.0-0 \
    libcairo-gobject2 \
    libpango-1.0-0 \
    libcairo2 \
    libgdk-pixbuf2.0-0 \
    libgtk-3-0 \
    libgcc1 \
    libxcursor1 \
    libxrender1 \
    libxtst6 \
    libxinerama1 \
    libxrandr2 \
    libasound2 \
    libpangocairo-1.0-0 \
    libatk1.0-0 \
    libcups2 \
    libcups2-dev \
    libatspi2.0-0 \
    libappindicator3-1 \
    xdg-utils \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Install ffmpeg and Chrome dependencies (use apt-get for Ubuntu)
# RUN apt-get update && apt-get install -y \
#     ffmpeg \
#     wget \
#     gnupg \
#     ca-certificates \
#     procps \
#     libxss1 \
#     libgconf-2-4 \
#     libxrandr2 \
#     libasound2 \
#     libpangocairo-1.0-0 \
#     libatk1.0-0 \
#     libcairo-gobject2 \
#     libgtk-3-0 \
#     libgdk-pixbuf2.0-0 \
#     libxcomposite1 \
#     libxcursor1 \
#     libxdamage1 \
#     libxi6 \
#     libxtst6 \
#     libnss3 \
#     libcups2 \
#     && rm -rf /var/lib/apt/lists/*

# # Install Google Chrome
# RUN wget -q -O - https://dl-ssl.google.com/linux/linux_signing_key.pub | apt-key add - \
#     && sh -c 'echo "deb [arch=amd64] http://dl.google.com/linux/chrome/deb/ stable main" >> /etc/apt/sources.list.d/google.list' \
#     && apt-get update \
#     && apt-get install -y google-chrome-stable \
#     && rm -rf /var/lib/apt/lists/*

# # Tell Puppeteer to skip downloading Chromium (we'll use the installed one)
# ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
#     PUPPETEER_EXECUTABLE_PATH=/usr/bin/google-chrome


ENV BASE_URL=http://localhost:3000

COPY . /home/app/

WORKDIR /home/app/

run npm install

ENV PORT=3000

EXPOSE 3000

CMD ["node", "app"]
