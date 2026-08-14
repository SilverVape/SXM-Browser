const chokidar = require('chokidar');
const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

// Create reusable transporter object using SMTP transport
let transporter = null;

if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT || 587,
    secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

let currentWatcher = null;

function startWatcher(dirsToWatch) {
  if (currentWatcher) {
    currentWatcher.close();
    currentWatcher = null;
  }

  if (!dirsToWatch) return;
  const paths = Array.isArray(dirsToWatch) ? dirsToWatch : [dirsToWatch];
  const validPaths = paths.filter(p => fs.existsSync(p));
  
  if (validPaths.length === 0) {
    console.log('Skipping watcher, no valid directories provided.');
    return;
  }

  console.log(`Starting chokidar watcher on ${validPaths.join(', ')}...`);
  
  const globPaths = validPaths.map(p => path.join(p, '**/*.wav'));
  
  // Watch for new .wav files
  const watcher = chokidar.watch(globPaths, {
    ignored: /(^|[\/\\])\../, // ignore dotfiles
    persistent: true,
    ignoreInitial: true, // ignore files that are already there
  });

  watcher.on('add', async (filePath) => {
    console.log(`New bounce detected: ${filePath}`);
    
    if (transporter && process.env.NOTIFICATION_EMAILS) {
      try {
        const fileName = path.basename(filePath);
        // Hide sensitive path information by just using the filename
        const projectNameMatch = filePath.match(/\/([^\/]+)\/[^\/]+\.wav$/);
        const projectName = projectNameMatch ? projectNameMatch[1] : 'Unknown Project';
        
        const mailOptions = {
          from: `"KSHMR Browser" <${process.env.SMTP_USER}>`,
          to: process.env.NOTIFICATION_EMAILS, // comma separated list
          subject: `New Bounce: ${fileName}`,
          text: `A new bounce was detected for project "${projectName}".\n\nFilename: ${fileName}\n\nListen or review in the project folder.`,
          html: `<h3>New Bounce Detected</h3>
                 <p>Project: <strong>${projectName}</strong></p>
                 <p>Filename: <strong>${fileName}</strong></p>
                 <p>Listen or review in the project folder.</p>`
        };

        const info = await transporter.sendMail(mailOptions);
        console.log('Message sent: %s', info.messageId);
      } catch (err) {
        console.error('Error sending email:', err);
      }
    } else {
      console.log('No transporter or emails configured, skipping email notification.');
    }
  });

  currentWatcher = watcher;
  return watcher;
}

module.exports = { startWatcher };
