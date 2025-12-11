const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const { marked } = require('marked');

// Configure marked
marked.setOptions({
  breaks: true,
  gfm: true
});

// Professional CSS for market study
const cssStyles = `
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;600;700;900&display=swap');
    
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: 'Inter', -apple-system, sans-serif;
      line-height: 1.7;
      color: #1a1a1a;
      max-width: 210mm;
      margin: 0 auto;
      padding: 15mm 20mm;
      font-size: 10.5pt;
      background: white;
    }
    
    /* Headers */
    h1 {
      color: #0f172a;
      font-size: 28pt;
      font-weight: 900;
      margin-bottom: 8pt;
      page-break-after: avoid;
      letter-spacing: -0.5pt;
    }
    
    h2 {
      color: #1e293b;
      font-size: 18pt;
      font-weight: 700;
      margin-top: 24pt;
      margin-bottom: 12pt;
      page-break-after: avoid;
      border-bottom: 3px solid #3b82f6;
      padding-bottom: 6pt;
    }
    
    h3 {
      color: #334155;
      font-size: 13pt;
      font-weight: 600;
      margin-top: 18pt;
      margin-bottom: 8pt;
      page-break-after: avoid;
    }
    
    h4 {
      color: #475569;
      font-size: 11pt;
      font-weight: 600;
      margin-top: 12pt;
      margin-bottom: 6pt;
    }
    
    /* Paragraphs and Lists */
    p {
      margin-bottom: 10pt;
      text-align: justify;
      color: #334155;
    }
    
    ul, ol {
      margin-bottom: 10pt;
      padding-left: 24pt;
      color: #334155;
    }
    
    li {
      margin-bottom: 4pt;
    }
    
    /* Tables */
    table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      margin: 16pt 0;
      page-break-inside: avoid;
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
      border-radius: 8px;
      overflow: hidden;
    }
    
    th {
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      color: white;
      padding: 10pt 12pt;
      text-align: left;
      font-weight: 600;
      font-size: 9.5pt;
      letter-spacing: 0.3pt;
    }
    
    td {
      padding: 8pt 12pt;
      border-bottom: 1px solid #e5e7eb;
      font-size: 9.5pt;
    }
    
    tr:nth-child(even) {
      background-color: #f8fafc;
    }
    
    tr:hover {
      background-color: #f1f5f9;
    }
    
    /* Code blocks */
    code {
      background: linear-gradient(135deg, #f3f4f6 0%, #e5e7eb 100%);
      padding: 2pt 5pt;
      border-radius: 4px;
      font-family: 'SF Mono', 'Monaco', monospace;
      font-size: 9pt;
      color: #dc2626;
    }
    
    pre {
      background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
      color: #f1f5f9;
      padding: 12pt;
      border-radius: 8px;
      overflow-x: auto;
      margin: 12pt 0;
      page-break-inside: avoid;
      box-shadow: 0 4px 6px rgba(0,0,0,0.1);
    }
    
    pre code {
      background: transparent;
      color: #f1f5f9;
      padding: 0;
    }
    
    /* Special Elements */
    blockquote {
      border-left: 4px solid #3b82f6;
      padding-left: 16pt;
      margin: 16pt 0;
      font-style: italic;
      color: #64748b;
      background: #f1f5f9;
      padding: 12pt 16pt;
      border-radius: 0 8px 8px 0;
    }
    
    hr {
      border: none;
      border-top: 3px solid #e5e7eb;
      margin: 24pt 0;
    }
    
    strong {
      font-weight: 700;
      color: #0f172a;
    }
    
    /* Executive Summary Box */
    #resumen-ejecutivo + p,
    #resumen-ejecutivo + p + h3,
    #resumen-ejecutivo + p + h3 + ul {
      background: linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%);
      padding: 16pt;
      border-radius: 8px;
      border: 2px solid #3b82f6;
      margin: 16pt 0;
    }
    
    /* Key Metrics Highlight */
    .metrics-box {
      background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
      padding: 12pt;
      border-radius: 8px;
      border-left: 4px solid #f59e0b;
      margin: 12pt 0;
    }
    
    /* Competitive Advantage */
    table th:first-child {
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
    }
    
    /* CTG Highlighting */
    td:contains("CTG"),
    th:contains("CTG") {
      font-weight: 700;
    }
    
    /* Success indicators */
    td:contains("✅") {
      color: #059669;
      font-weight: 600;
    }
    
    /* Warning indicators */
    td:contains("⚠️") {
      color: #f59e0b;
    }
    
    /* Error indicators */
    td:contains("❌") {
      color: #dc2626;
    }
    
    /* Page breaks */
    .page-break {
      page-break-after: always;
    }
    
    /* Cover page styling */
    .cover-page {
      text-align: center;
      padding-top: 100pt;
      page-break-after: always;
    }
    
    .cover-page h1 {
      font-size: 42pt;
      color: #0f172a;
      margin-bottom: 20pt;
    }
    
    .cover-page .subtitle {
      font-size: 18pt;
      color: #475569;
      margin-bottom: 40pt;
    }
    
    .cover-page .meta {
      font-size: 11pt;
      color: #64748b;
      margin-top: 60pt;
    }
    
    /* Footer */
    .footer {
      position: fixed;
      bottom: 10mm;
      left: 20mm;
      right: 20mm;
      font-size: 8pt;
      color: #94a3b8;
      border-top: 1px solid #e5e7eb;
      padding-top: 5pt;
    }
    
    @media print {
      body {
        font-size: 10pt;
      }
      h1 { font-size: 24pt; }
      h2 { font-size: 16pt; }
      h3 { font-size: 12pt; }
      table { box-shadow: none; }
    }
  </style>
`;

async function generateMarketStudyPDF() {
  console.log('\n🚀 Generating CTG Market Study PDF...');
  
  try {
    // Read markdown
    const markdown = fs.readFileSync(path.join(__dirname, 'CTG-Market-Study-2024.md'), 'utf8');
    
    // Convert to HTML
    let html = marked(markdown);
    
    // Add special formatting
    html = html.replace(/<table>/g, '<table class="data-table">');
    html = html.replace(/\$([0-9,.]+[KMBT]?)/g, '<strong class="money">$$$1</strong>');
    html = html.replace(/CTG Token/g, '<strong class="ctg-highlight">CTG Token</strong>');
    
    // Create full HTML
    const fullHtml = `
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8">
        <title>CTG Token - Market Study 2024</title>
        ${cssStyles}
      </head>
      <body>
        <div class="cover-page">
          <div style="width: 120pt; height: 120pt; margin: 0 auto 30pt; background: linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%); border-radius: 24pt;"></div>
          <h1>CTG Token</h1>
          <div class="subtitle">Estudio de Mercado Profesional</div>
          <div class="subtitle">Análisis del Mercado de Turismo Blockchain</div>
          <div class="meta">
            <p>Documento Confidencial</p>
            <p>Noviembre 2024</p>
            <p>Versión 1.0</p>
          </div>
        </div>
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
    await page.setContent(fullHtml, { waitUntil: 'networkidle0' });
    
    // Generate PDF
    await page.pdf({
      path: path.join(__dirname, 'CTG-Market-Study-Professional-2024.pdf'),
      format: 'A4',
      printBackground: true,
      margin: {
        top: '15mm',
        right: '15mm',
        bottom: '20mm',
        left: '15mm'
      },
      displayHeaderFooter: true,
      headerTemplate: `
        <div style="width: 100%; font-size: 8pt; color: #94a3b8; text-align: center; padding-top: 8mm;">
          <span>CTG Token - Market Study 2024</span>
        </div>
      `,
      footerTemplate: `
        <div style="width: 100%; font-size: 8pt; color: #94a3b8; display: flex; justify-content: space-between; padding: 0 15mm;">
          <span>Confidential - Investment Grade Analysis</span>
          <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
        </div>
      `
    });
    
    await browser.close();
    
    // Get file stats
    const stats = fs.statSync(path.join(__dirname, 'CTG-Market-Study-Professional-2024.pdf'));
    const fileSizeInMB = (stats.size / (1024 * 1024)).toFixed(2);
    
    console.log(`✅ Market Study PDF generated successfully!`);
    console.log(`📄 File: CTG-Market-Study-Professional-2024.pdf`);
    console.log(`📊 Size: ${fileSizeInMB} MB`);
    console.log(`📍 Location: ${path.join(__dirname, 'CTG-Market-Study-Professional-2024.pdf')}`);
    
  } catch (error) {
    console.error('❌ Error generating PDF:', error.message);
  }
}

// Run
generateMarketStudyPDF();