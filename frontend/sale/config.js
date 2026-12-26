/* eslint-env browser */
// The sale page stays closed while saleAddress is empty. Fill it only with a
// deployed and reviewed CTGSale address.
window.CTG_SALE_CONFIG = window.CTG_SALE_CONFIG || {
  saleAddress: "",
  termsUrl: "", // published, legally reviewed sale terms
  chainId: 137,
  chainName: "Polygon PoS",
  rpcUrl: "https://polygon.drpc.org",
  explorer: "https://polygonscan.com",
  ctgAddress: "0xe4200d6beD0DB8E720Cbb840c572182676515132",
  usdcAddress: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359"
};
