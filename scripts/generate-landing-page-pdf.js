const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

async function generateLandingPagePDF() {
  console.log('🚀 Starting Landing Page PDF generation...\n');
  
  const htmlPath = path.resolve(__dirname, '../ctg-one-landing-page.html');
  const pdfPath = path.resolve(__dirname, '../CTG-One-Landing-Page-Preview.pdf');
  
  // Check if HTML file exists
  if (!fs.existsSync(htmlPath)) {
    console.error('❌ Error: ctg-one-landing-page.html not found!');
    console.log('Please ensure the landing page HTML exists in the project directory.');
    process.exit(1);
  }
  
  console.log('📄 HTML File:', htmlPath);
  console.log('📄 PDF Output:', pdfPath);
  console.log('\n⏳ Launching browser...');
  
  // Launch browser
  const browser = await chromium.launch({
    headless: true
  });
  
  console.log('✅ Browser launched');
  console.log('⏳ Loading landing page...');
  
  const page = await browser.newPage();
  
  // Set viewport for better rendering
  await page.setViewportSize({ width: 1920, height: 1080 });
  
  // Load the HTML file
  await page.goto(`file://${htmlPath}`, {
    waitUntil: 'networkidle'
  });
  
  console.log('✅ Page loaded');
  console.log('⏳ Waiting for page to fully render...');
  
  // Wait for fonts and styles to load
  await page.waitForTimeout(1500);
  
  console.log('✅ Page rendered');
  console.log('⏳ Generating PDF...');
  
  // Generate PDF with optimized settings for landing page
  await page.pdf({
    path: pdfPath,
    format: 'A4',
    printBackground: true,
    margin: {
      top: '0px',
      right: '0px',
      bottom: '0px',
      left: '0px'
    },
    displayHeaderFooter: false,
    preferCSSPageSize: false,
    scale: 0.8 // Slightly reduce scale to fit content better
  });
  
  console.log('✅ PDF generated successfully!');
  
  await browser.close();
  
  // Get file size
  const stats = fs.statSync(pdfPath);
  const fileSizeInBytes = stats.size;
  const fileSizeInMB = (fileSizeInBytes / (1024 * 1024)).toFixed(2);
  
  console.log('\n' + '='.repeat(60));
  console.log('🎉 Landing Page PDF Generation Complete!');
  console.log('='.repeat(60));
  console.log(`\n📄 File: ${path.basename(pdfPath)}`);
  console.log(`📁 Location: ${pdfPath}`);
  console.log(`📊 Size: ${fileSizeInMB} MB`);
  console.log(`\n✨ Your CTG One landing page preview is ready!`);
  console.log(`\n💡 This preview showcases:`);
  console.log(`   • Hero section with branding`);
  console.log(`   • Key statistics and metrics`);
  console.log(`   • Feature highlights`);
  console.log(`   • CTG Ecosystem overview`);
  console.log(`   • Tokenomics breakdown`);
  console.log(`   • Roadmap timeline`);
  console.log(`\n✅ Perfect for presentations and stakeholder reviews!\n`);
}

generateLandingPagePDF().catch(error => {
  console.error('\n❌ Error generating landing page PDF:');
  console.error(error);
  process.exit(1);
});
