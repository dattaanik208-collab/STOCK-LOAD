// Creates a messy sample file so you can test before using the real client file.
import * as XLSX from "xlsx";
const rows = [
  ["Item Code", "Item Name", "Qty", "UOM", "Location"],
  ["a-100", "Steel Bolt M8", 120, "pcs", "Bin A1"],
  [" B-200 ", "  Copper   Wire ", "1,250", "Mtrs", "Bin B2"],
  ["C-300", "Paint Red", 40, "Ltr", "Bin C3"],
  ["", "No code item", 5, "pcs", "Bin A1"],
  ["D-400", "Bad Qty Item", "abc", "pcs", "Bin A2"],
  ["E-500", "Negative Item", -3, "pcs", "Bin A3"],
  ["A-100", "Duplicate of first", 7, "pcs", "Bin A1"],
  [null, null, null, null, null],
  ["F-600", "Clean Item", 15, "PCS", "Bin D4"],
];
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Stock");
XLSX.writeFile(wb, "data/sample_stock.xlsx");
console.log("Created data/sample_stock.xlsx");
