# CTG One Token - Benchmark Report

## 📊 Overview

This directory contains comprehensive benchmark data and reports for the CTG One token v2.0, including gas usage analysis, cost projections, and performance metrics.

## 📁 Files Included

1. **`benchmark-report.html`** - Interactive HTML report with charts and graphs
2. **`benchmark-results.json`** - Raw benchmark data in JSON format
3. **`scripts/benchmark.js`** - Benchmark script for gas analysis

## 🌐 Viewing the HTML Report

### Option 1: Open in Browser (Recommended)

Simply double-click `benchmark-report.html` or open it with your browser:

```bash
open benchmark-report.html
```

The report includes:
- 📈 Interactive charts (powered by Chart.js)
- 📊 Detailed gas usage tables
- 💰 Cost analysis with projections
- 🚀 Performance comparisons
- ⭐ Industry benchmarks

### Option 2: View in VS Code

1. Right-click `benchmark-report.html`
2. Select "Open with Live Server" (if you have the extension)
3. Or use "Open Preview"

## 📄 Converting to PDF

### Method 1: Chrome/Edge (Best Quality)

1. Open `benchmark-report.html` in Chrome or Edge
2. Press `Cmd + P` (Mac) or `Ctrl + P` (Windows)
3. Select "Save as PDF" as the destination
4. Configure print settings:
   - **Layout**: Portrait
   - **Paper size**: A4 or Letter
   - **Margins**: Default
   - **Scale**: 100% (or adjust to fit)
   - **Background graphics**: ✅ Enabled (important for charts!)
5. Click "Save"
6. Save as: `CTG-One-Benchmark-Report-v2.0.pdf`

### Method 2: Safari

1. Open `benchmark-report.html` in Safari
2. File → Export as PDF
3. Save the file

### Method 3: Using Command Line (wkhtmltopdf)

If you have wkhtmltopdf installed:

```bash
wkhtmltopdf benchmark-report.html CTG-One-Benchmark-Report-v2.0.pdf
```

Install wkhtmltopdf:
```bash
brew install wkhtmltopdf  # macOS
```

### Method 4: Online Converter

1. Visit: https://www.html2pdf.com/ or https://cloudconvert.com/
2. Upload `benchmark-report.html`
3. Convert and download

## 🔬 Running New Benchmarks

To regenerate benchmark data with latest changes:

```bash
# Run benchmark script
npx hardhat run scripts/benchmark.js --network hardhat

# This will:
# 1. Deploy the contract
# 2. Test all operations
# 3. Measure gas usage
# 4. Generate benchmark-results.json
```

## 📊 Benchmark Data Summary

### Key Metrics (from latest run)

| Operation | Gas Used | Cost (MATIC) | Cost (USD) |
|-----------|----------|--------------|------------|
| **Deployment** | 954,073 | 0.028622 | $0.0143 |
| **Transfer** | 36,738 | 0.001102 | $0.0006 |
| **Burn** | 36,114 | 0.001083 | $0.0005 |
| **Pause** | 29,207 | 0.000876 | $0.0004 |
| **Approve** | 46,406 | 0.001392 | $0.0007 |

*Based on 30 gwei gas price and $0.50 MATIC*

### Performance Ratings

- ⭐⭐⭐⭐⭐ **Gas Efficiency**: All operations < 100k gas
- ⭐⭐⭐⭐⭐ **Cost Efficiency**: Average $0.0006 per transfer
- ⭐⭐⭐⭐⭐ **Code Quality**: OpenZeppelin v5.0 standards
- ⭐⭐⭐⭐⭐ **Security**: 26/26 tests passing

## 📈 What's in the Report

### 1. Executive Summary
- Contract version and network info
- Test status and key metrics
- Overview of findings

### 2. Performance Metrics
- Deployment gas costs
- Average transfer costs
- Burn operation efficiency
- Administrative operations

### 3. Gas Usage Analysis
- Transfer operations (small, medium, large amounts)
- Approval & TransferFrom
- Burn operations
- Administrative functions
- Interactive charts and graphs

### 4. Cost Analysis
- Deployment costs
- Operation costs (MATIC & USD)
- Annual cost projections
- Usage scenario comparisons

### 5. Performance Analysis
- Efficiency ratings
- Industry comparisons
- Optimization metrics

### 6. Technical Specifications
- Contract features
- Implementation details
- Compliance status

### 7. Recommendations
- Production readiness checklist
- Pre-deployment requirements
- Optimization notes

### 8. Conclusion
- Key findings summary
- Final recommendation
- Next steps

## 🎨 Report Features

### Interactive Elements

- **📊 Dynamic Charts**: Three interactive Chart.js visualizations
  - Transfer operations gas usage
  - All operations comparison
  - Annual cost projections

- **📋 Detailed Tables**: Comprehensive data tables for all operations

- **🎯 Color-Coded Metrics**: Visual indicators for performance

- **📱 Responsive Design**: Looks great on all screen sizes

### Print-Optimized

- Clean page breaks for PDF generation
- Print-friendly styling
- Proper margins and spacing
- High-contrast for readability

## 💡 Tips for Best PDF Output

1. **Use Chrome/Edge** for best PDF quality
2. **Enable background graphics** to include charts
3. **Set scale to 100%** for accurate sizing
4. **Use landscape** for wide tables (optional)
5. **Check "Print headers and footers"** for page numbers

## 🔄 Updating the Report

If you make changes to the contract and want updated benchmarks:

1. Run the benchmark script:
   ```bash
   npx hardhat run scripts/benchmark.js --network hardhat
   ```

2. The script will generate fresh data in `benchmark-results.json`

3. Open `benchmark-report.html` in a browser - it has the latest data embedded

4. Convert to PDF using any of the methods above

## 📞 Questions?

For questions about the benchmark data:
- Review the `benchmark.js` script to see methodology
- Check `benchmark-results.json` for raw data
- See the HTML report for detailed analysis

## 📚 Additional Resources

- **README.md** - Main project documentation
- **IMPROVEMENTS.md** - v2.0 improvement details
- **RELEASE_NOTES_v2.0.md** - Full release notes
- **PROJECT_SUMMARY.md** - Project overview

---

**Generated**: November 24, 2025  
**Version**: 2.0  
**Network**: Polygon PoS  
**Status**: ✅ Production Ready

*Built with ❤️ for the CTG Ecosystem*
