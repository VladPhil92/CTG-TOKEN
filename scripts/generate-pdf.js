const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

async function generatePDF() {
  console.log('🚀 Starting PDF generation...\n');
  
  const htmlPath = path.resolve(__dirname, '../benchmark-report.html');
  const pdfPath = path.resolve(__dirname, '../CTG-One-Benchmark-Report-v2.0.pdf');
  
  // Check if HTML file exists
  if (!fs.existsSync(htmlPath)) {
    console.error('❌ Error: benchmark-report.html not found!');
    console.log('Please ensure the HTML report exists in the project directory.');
    process.exit(1);
  }
  
  console.log('📄 HTML Report:', htmlPath);
  console.log('📄 PDF Output:', pdfPath);
  console.log('\n⏳ Launching browser...');
  
  // Launch browser
  const browser = await chromium.launch({
    headless: true
  });
  
  console.log('✅ Browser launched');
  console.log('⏳ Loading HTML page...');
  
  const page = await browser.newPage();
  
  // Load the HTML file
  await page.goto(`file://${htmlPath}`, {
    waitUntil: 'networkidle'
  });
  
  console.log('✅ Page loaded');
  console.log('⏳ Waiting for charts to render...');
  
  // Wait for Chart.js to render all charts
  await page.waitForTimeout(2000);
  
  console.log('✅ Charts rendered');
  console.log('⏳ Generating PDF...');
  
  // Generate PDF
  await page.pdf({
    path: pdfPath,
    format: 'A4',
    printBackground: true,
    margin: {
      top: '20px',
      right: '20px',
      bottom: '20px',
      left: '20px'
    },
    displayHeaderFooter: true,
    headerTemplate: '<div style="font-size: 10px; width: 100%; text-align: center; color: #666;"></div>',
    footerTemplate: '<div style="font-size: 10px; width: 100%; text-align: center; color: #666; padding: 5px;">CTG One Benchmark Report v2.0 | Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>'
  });
  
  console.log('✅ PDF generated successfully!');
  
  await browser.close();
  
  // Get file size
  const stats = fs.statSync(pdfPath);
  const fileSizeInBytes = stats.size;
  const fileSizeInMB = (fileSizeInBytes / (1024 * 1024)).toFixed(2);
  
  console.log('\n' + '='.repeat(60));
  console.log('🎉 PDF Generation Complete!');
  console.log('='.repeat(60));
  console.log(`\n📄 File: ${path.basename(pdfPath)}`);
  console.log(`📁 Location: ${pdfPath}`);
  console.log(`📊 Size: ${fileSizeInMB} MB`);
  console.log(`\n✅ The PDF is ready to share!\n`);
}

generatePDF().catch(error => {
  console.error('\n❌ Error generating PDF:');
  console.error(error);
  process.exit(1);
});
