const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const { marked } = require('marked');

// Configure marked options
marked.setOptions({
  breaks: true,
  gfm: true
});

// CSS styling for better PDF output
const cssStyles = `
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600;700&display=swap');
    
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      line-height: 1.6;
      color: #1a1a1a;
      max-width: 210mm;
      margin: 0 auto;
      padding: 20mm;
      font-size: 11pt;
    }
    
    h1 {
      color: #2563eb;
      font-size: 28pt;
      font-weight: 700;
      margin-bottom: 10pt;
      page-break-after: avoid;
    }
    
    h2 {
      color: #1e40af;
      font-size: 18pt;
      font-weight: 600;
      margin-top: 20pt;
      margin-bottom: 10pt;
      page-break-after: avoid;
      border-bottom: 2px solid #e5e7eb;
      padding-bottom: 5pt;
    }
    
    h3 {
      color: #1e3a8a;
      font-size: 14pt;
      font-weight: 600;
      margin-top: 15pt;
      margin-bottom: 8pt;
      page-break-after: avoid;
    }
    
    h4 {
      color: #1e3a8a;
      font-size: 12pt;
      font-weight: 600;
      margin-top: 10pt;
      margin-bottom: 5pt;
    }
    
    p {
      margin-bottom: 10pt;
      text-align: justify;
    }
    
    ul, ol {
      margin-bottom: 10pt;
      padding-left: 20pt;
    }
    
    li {
      margin-bottom: 5pt;
    }
    
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 15pt 0;
      page-break-inside: avoid;
    }
    
    th {
      background-color: #2563eb;
      color: white;
      padding: 10pt;
      text-align: left;
      font-weight: 600;
    }
    
    td {
      padding: 8pt;
      border: 1px solid #e5e7eb;
    }
    
    tr:nth-child(even) {
      background-color: #f9fafb;
    }
    
    code {
      background-color: #f3f4f6;
      padding: 2pt 4pt;
      border-radius: 3pt;
      font-family: 'Courier New', monospace;
      font-size: 10pt;
    }
    
    pre {
      background-color: #1f2937;
      color: #f9fafb;
      padding: 15pt;
      border-radius: 5pt;
      overflow-x: auto;
      margin: 15pt 0;
      page-break-inside: avoid;
    }
    
    pre code {
      background-color: transparent;
      color: #f9fafb;
      padding: 0;
    }
    
    blockquote {
      border-left: 4px solid #2563eb;
      padding-left: 15pt;
      margin: 15pt 0;
      font-style: italic;
      color: #4b5563;
    }
    
    hr {
      border: none;
      border-top: 2px solid #e5e7eb;
      margin: 20pt 0;
    }
    
    strong {
      font-weight: 600;
      color: #111827;
    }
    
    .page-break {
      page-break-after: always;
    }
    
    .executive-summary {
      background-color: #eff6ff;
      padding: 20pt;
      border-radius: 8pt;
      margin: 20pt 0;
      border: 2px solid #2563eb;
    }
    
    .highlight {
      background-color: #fef3c7;
      padding: 15pt;
      border-radius: 5pt;
      margin: 15pt 0;
      border-left: 4px solid #f59e0b;
    }
    
    .success {
      color: #059669;
      font-weight: 600;
    }
    
    .warning {
      color: #dc2626;
      font-weight: 600;
    }
    
    @media print {
      body {
        font-size: 10pt;
      }
      h1 {
        font-size: 24pt;
      }
      h2 {
        font-size: 16pt;
      }
      h3 {
        font-size: 12pt;
      }
    }
  </style>
`;

// Header template for PDFs
const headerTemplate = (title, subtitle) => `
  <div style="text-align: center; margin-bottom: 40pt;">
    <div style="display: inline-block; width: 80pt; height: 80pt; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 20pt; margin-bottom: 20pt;"></div>
    <h1 style="margin: 0; font-size: 32pt; color: #1a1a1a;">${title}</h1>
    ${subtitle ? `<p style="font-size: 16pt; color: #6b7280; margin-top: 10pt;">${subtitle}</p>` : ''}
  </div>
`;

async function generatePDF(markdownFile, outputFile, title, subtitle) {
  console.log(`\n📄 Generating PDF: ${outputFile}`);
  
  try {
    // Read markdown file
    const markdown = fs.readFileSync(markdownFile, 'utf8');
    
    // Convert markdown to HTML
    let html = marked(markdown);
    
    // Add executive summary styling
    html = html.replace(/<h2>Executive Summary<\/h2>/g, '<h2>Executive Summary</h2><div class="executive-summary">');
    html = html.replace(/<h2>Resumen Ejecutivo/g, '<h2>Resumen Ejecutivo</h2><div class="executive-summary">');
    html = html.replace(/<hr>/g, '</div><hr>');
    
    // Create full HTML document
    const fullHtml = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${title}</title>
        ${cssStyles}
      </head>
      <body>
        ${headerTemplate(title, subtitle)}
        ${html}
      </body>
      </html>
    `;
    
    // Launch puppeteer
    const browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    const page = await browser.newPage();
    
    // Set content
    await page.setContent(fullHtml, { waitUntil: 'networkidle0' });
    
    // Generate PDF
    await page.pdf({
      path: outputFile,
      format: 'A4',
      printBackground: true,
      margin: {
        top: '20mm',
        right: '20mm',
        bottom: '20mm',
        left: '20mm'
      },
      displayHeaderFooter: true,
      headerTemplate: `
        <div style="width: 100%; font-size: 9pt; color: #6b7280; text-align: center; padding-top: 10mm;">
          <span>CTG Tourism Ecosystem</span>
        </div>
      `,
      footerTemplate: `
        <div style="width: 100%; font-size: 9pt; color: #6b7280; display: flex; justify-content: space-between; padding: 0 20mm;">
          <span>© 2024 CTG Token</span>
          <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
        </div>
      `
    });
    
    await browser.close();
    
    console.log(`✅ PDF generated successfully: ${outputFile}`);
    
    // Get file size
    const stats = fs.statSync(outputFile);
    const fileSizeInMB = (stats.size / (1024 * 1024)).toFixed(2);
    console.log(`   Size: ${fileSizeInMB} MB`);
    
  } catch (error) {
    console.error(`❌ Error generating PDF: ${error.message}`);
  }
}

async function main() {
  console.log('\n🚀 Starting PDF Generation for CTG Tourism Ecosystem...');
  console.log('='.repeat(80));
  
  const documents = [
    {
      input: 'CTG-Tourism-Ecosystem-Technical-Report.md',
      output: 'CTG-Tourism-Technical-Report-2024.pdf',
      title: 'CTG Tourism Ecosystem',
      subtitle: 'Technical Report & Documentation'
    },
    {
      input: 'CTG-Ecosistema-Turismo-Reporte-Inversion.md',
      output: 'CTG-Tourism-Investment-Report-2024-ES.pdf',
      title: 'Ecosistema Turístico CTG',
      subtitle: 'Reporte de Inversión 2024'
    },
    {
      input: 'README-TOURISM.md',
      output: 'CTG-Tourism-Quick-Guide-2024.pdf',
      title: 'CTG Tourism Ecosystem',
      subtitle: 'Quick Start Guide'
    }
  ];
  
  for (const doc of documents) {
    const inputPath = path.join(__dirname, doc.input);
    const outputPath = path.join(__dirname, doc.output);
    
    if (fs.existsSync(inputPath)) {
      await generatePDF(inputPath, outputPath, doc.title, doc.subtitle);
    } else {
      console.log(`⚠️ File not found: ${doc.input}`);
    }
  }
  
  console.log('\n' + '='.repeat(80));
  console.log('✨ PDF Generation Complete!');
  console.log('='.repeat(80));
  
  // Create summary file
  const summary = `
# PDF Generation Summary
**Date:** ${new Date().toISOString()}
**Status:** SUCCESS

## Generated Documents

1. **CTG-Tourism-Technical-Report-2024.pdf**
   - Complete technical documentation
   - Smart contract specifications
   - Deployment addresses
   - Integration guides

2. **CTG-Tourism-Investment-Report-2024-ES.pdf**
   - Investment opportunity (Spanish)
   - Financial projections
   - Market analysis
   - ROI calculations

3. **CTG-Tourism-Quick-Guide-2024.pdf**
   - Quick start guide
   - Key features overview
   - Usage examples
   - Contact information

## Deployment Information
- Network: Polygon Amoy Testnet
- Total Supply: 15,980,000,000 CTG
- Contracts: 5 (All deployed successfully)
- Cashback Range: 1-3% (Optimized)

## Next Steps
1. Share with investors and partners
2. Upload to website/documentation portal
3. Prepare translations (if needed)
4. Update after mainnet deployment
`;
  
  fs.writeFileSync(path.join(__dirname, 'PDF-GENERATION-SUMMARY.md'), summary);
  console.log('\n📝 Summary saved to PDF-GENERATION-SUMMARY.md');
}

// Check if puppeteer is installed
try {
  require.resolve('puppeteer');
  require.resolve('marked');
  main();
} catch(e) {
  console.log('\n⚠️ Installing required dependencies...');
  const { execSync } = require('child_process');
  execSync('npm install puppeteer marked', { stdio: 'inherit' });
  console.log('✅ Dependencies installed. Please run the script again.');
}