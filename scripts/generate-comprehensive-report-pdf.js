const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

async function generateComprehensiveReportPDF() {
  console.log('🚀 Starting Comprehensive Token Report PDF generation...\n');
  
  const htmlPath = path.resolve(__dirname, '../ctg-one-comprehensive-report.html');
  const pdfPath = path.resolve(__dirname, '../CTG-One-Comprehensive-Report.pdf');
  
  // Check if HTML file exists
  if (!fs.existsSync(htmlPath)) {
    console.error('❌ Error: ctg-one-comprehensive-report.html not found!');
    console.log('Please ensure the report HTML exists in the project directory.');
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
  console.log('⏳ Loading comprehensive report...');
  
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
  await page.waitForTimeout(2000);
  
  console.log('✅ Page rendered');
  console.log('⏳ Generating comprehensive PDF...');
  
  // Generate PDF with optimized settings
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
    scale: 0.75
  });
  
  console.log('✅ PDF generated successfully!');
  
  await browser.close();
  
  // Get file size
  const stats = fs.statSync(pdfPath);
  const fileSizeInBytes = stats.size;
  const fileSizeInMB = (fileSizeInBytes / (1024 * 1024)).toFixed(2);
  
  console.log('\n' + '='.repeat(60));
  console.log('🎉 Comprehensive Token Report PDF Generation Complete!');
  console.log('='.repeat(60));
  console.log(`\n📄 File: ${path.basename(pdfPath)}`);
  console.log(`📁 Location: ${pdfPath}`);
  console.log(`📊 Size: ${fileSizeInMB} MB`);
  console.log(`\n✨ Your comprehensive CTG One token report is ready!`);
  console.log(`\n📋 Report Contents:`);
  console.log(`   1. Executive Summary`);
  console.log(`   2. Token Specifications`);
  console.log(`   3. Deployment Information`);
  console.log(`   4. Smart Contract Details`);
  console.log(`   5. Gas Optimization & Performance`);
  console.log(`   6. Testing & Quality Assurance`);
  console.log(`   7. Tokenomics & Distribution`);
  console.log(`   8. CTG Ecosystem`);
  console.log(`   9. Security Features`);
  console.log(`   10. MetaMask Integration`);
  console.log(`   11. Roadmap & Milestones`);
  console.log(`   12. Technical Documentation`);
  console.log(`\n✅ Perfect for technical reviews, investor presentations, and audits!\n`);
}

generateComprehensiveReportPDF().catch(error => {
  console.error('\n❌ Error generating comprehensive report PDF:');
  console.error(error);
  process.exit(1);
});
