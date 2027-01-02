import JSZip from "jszip";

// Native Excel charts, written as Office Open XML after ExcelJS has saved the
// workbook. ExcelJS cannot draw charts. The parts below open in Excel, Google
// Sheets and LibreOffice.

export type ExcelChartKind = "bar" | "column" | "line" | "pie" | "donut";

export type ExcelChartSpec = {
  categories: string;
  chart: ExcelChartKind;
  sheetFile: string;
  title: string;
  values: string;
};

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function chartBody(spec: ExcelChartSpec): string {
  const title = escapeXml(spec.title);
  const cats = escapeXml(spec.categories);
  const vals = escapeXml(spec.values);
  const series = `<c:ser>
          <c:idx val="0"/>
          <c:order val="0"/>
          <c:tx><c:v>${title}</c:v></c:tx>
          <c:cat><c:strRef><c:f>${cats}</c:f></c:strRef></c:cat>
          <c:val><c:numRef><c:f>${vals}</c:f></c:numRef></c:val>
        </c:ser>`;
  if (spec.chart === "pie" || spec.chart === "donut") {
    const tag = spec.chart === "donut" ? "doughnutChart" : "pieChart";
    const hole = spec.chart === "donut" ? `<c:holeSize val="50"/>` : "";
    return `<c:${tag}>${series}${hole}<c:dLbls><c:showPercent val="1"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/></c:dLbls></c:${tag}>`;
  }
  if (spec.chart === "line") {
    return `<c:lineChart>
        <c:grouping val="standard"/>
        ${series}
        <c:marker val="1"/>
        <c:axId val="1"/>
        <c:axId val="2"/>
      </c:lineChart>
      <c:catAx>
        <c:axId val="1"/>
        <c:scaling><c:orientation val="minMax"/></c:scaling>
        <c:delete val="0"/>
        <c:axPos val="b"/>
        <c:majorTickMark val="out"/>
        <c:minorTickMark val="none"/>
        <c:crossAx val="2"/>
      </c:catAx>
      <c:valAx>
        <c:axId val="2"/>
        <c:scaling><c:orientation val="minMax"/></c:scaling>
        <c:delete val="0"/>
        <c:axPos val="l"/>
        <c:majorTickMark val="out"/>
        <c:minorTickMark val="none"/>
        <c:crossAx val="1"/>
      </c:valAx>`;
  }
  const barDir = spec.chart === "bar" ? "bar" : "col";
  return `<c:barChart>
        <c:barDir val="${barDir}"/>
        <c:grouping val="clustered"/>
        ${series}
        <c:axId val="1"/>
        <c:axId val="2"/>
      </c:barChart>
      <c:catAx>
        <c:axId val="1"/>
        <c:scaling><c:orientation val="minMax"/></c:scaling>
        <c:delete val="0"/>
        <c:axPos val="${spec.chart === "bar" ? "l" : "b"}"/>
        <c:majorTickMark val="out"/>
        <c:minorTickMark val="none"/>
        <c:crossAx val="2"/>
      </c:catAx>
      <c:valAx>
        <c:axId val="2"/>
        <c:scaling><c:orientation val="minMax"/></c:scaling>
        <c:delete val="0"/>
        <c:axPos val="${spec.chart === "bar" ? "b" : "l"}"/>
        <c:majorTickMark val="out"/>
        <c:minorTickMark val="none"/>
        <c:crossAx val="1"/>
      </c:valAx>`;
}

function chartXml(spec: ExcelChartSpec): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:chart>
    <c:title>
      <c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${escapeXml(spec.title)}</a:t></a:r></a:p></c:rich></c:tx>
      <c:overlay val="0"/>
    </c:title>
    <c:autoTitleDeleted val="0"/>
    <c:plotArea>
      <c:layout/>
      ${chartBody(spec)}
    </c:plotArea>
    <c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend>
    <c:plotVisOnly val="1"/>
    <c:dispBlanksAs val="gap"/>
  </c:chart>
</c:chartSpace>`;
}

function drawingXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <xdr:twoCellAnchor>
    <xdr:from><xdr:col>3</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>
    <xdr:to><xdr:col>10</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>16</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>
    <xdr:graphicFrame macro="">
      <xdr:nvGraphicFramePr>
        <xdr:cNvPr id="2" name="Chart 1"/>
        <xdr:cNvGraphicFramePr/>
      </xdr:nvGraphicFramePr>
      <xdr:xfrm>
        <a:off x="0" y="0"/>
        <a:ext cx="0" cy="0"/>
      </xdr:xfrm>
      <a:graphic>
        <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
          <c:chart r:id="rId1"/>
        </a:graphicData>
      </a:graphic>
    </xdr:graphicFrame>
    <xdr:clientData/>
  </xdr:twoCellAnchor>
</xdr:wsDr>`;
}

function drawingRels(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/>
</Relationships>`;
}

function sheetRels(
  existing: string | null,
  relId: number,
  drawingIndex: number
): string {
  const relationship = `<Relationship Id="rId${relId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${drawingIndex}.xml"/>`;
  if (!existing) {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relationship}</Relationships>`;
  }
  if (existing.includes("/drawing")) {
    return existing;
  }
  return existing.replace(
    "</Relationships>",
    `${relationship}</Relationships>`
  );
}

function nextRelId(existing: string | null): number {
  if (!existing) {
    return 1;
  }
  const ids = [...existing.matchAll(/Id="rId(\d+)"/g)].map((match) =>
    Number(match[1])
  );
  return (ids.length > 0 ? Math.max(...ids) : 0) + 1;
}

function addContentTypes(xml: string, drawingIndex: number): string {
  const extras = [
    `<Override PartName="/xl/charts/chart${drawingIndex}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`,
    `<Override PartName="/xl/drawings/drawing${drawingIndex}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`,
  ];
  let next = xml;
  for (const extra of extras) {
    if (!next.includes(extra)) {
      next = next.replace("</Types>", `${extra}</Types>`);
    }
  }
  return next;
}

function attachDrawing(sheetXml: string, relId: number): string {
  if (sheetXml.includes("<drawing ")) {
    return sheetXml;
  }
  return sheetXml.replace(
    "</worksheet>",
    `<drawing r:id="rId${relId}"/></worksheet>`
  );
}

export async function injectExcelCharts(
  workbook: Buffer,
  charts: ExcelChartSpec[]
): Promise<Buffer> {
  if (charts.length === 0) {
    return workbook;
  }
  const zip = await JSZip.loadAsync(workbook);
  const typesFile = zip.file("[Content_Types].xml");
  if (!typesFile) {
    throw new Error("The spreadsheet is missing its content types.");
  }
  let types = await typesFile.async("string");
  const loaded = await Promise.all(
    charts.map(async (spec) => {
      const sheetPath = `xl/worksheets/${spec.sheetFile}`;
      const sheetFile = zip.file(sheetPath);
      if (!sheetFile) {
        throw new Error(`The spreadsheet is missing ${spec.sheetFile}.`);
      }
      const relsPath = `xl/worksheets/_rels/${spec.sheetFile}.rels`;
      const relsFile = zip.file(relsPath);
      return {
        existingRels: relsFile ? await relsFile.async("string") : null,
        relsPath,
        sheetPath,
        sheetXml: await sheetFile.async("string"),
        spec,
      };
    })
  );
  for (const [index, item] of loaded.entries()) {
    const drawingIndex = index + 1;
    const relId = nextRelId(item.existingRels);
    zip.file(`xl/charts/chart${drawingIndex}.xml`, chartXml(item.spec));
    zip.file(`xl/drawings/drawing${drawingIndex}.xml`, drawingXml());
    zip.file(
      `xl/drawings/_rels/drawing${drawingIndex}.xml.rels`,
      drawingRels().replaceAll("chart1.xml", `chart${drawingIndex}.xml`)
    );
    zip.file(item.relsPath, sheetRels(item.existingRels, relId, drawingIndex));
    zip.file(item.sheetPath, attachDrawing(item.sheetXml, relId));
    types = addContentTypes(types, drawingIndex);
  }
  zip.file("[Content_Types].xml", types);
  const packed = await zip.generateAsync({
    compression: "DEFLATE",
    type: "nodebuffer",
  });
  return Buffer.from(packed);
}

export function chartFormulaRef(
  sheetName: string,
  column: string,
  firstRow: number,
  lastRow: number
): string {
  const quoted = /[^A-Za-z0-9]/.test(sheetName)
    ? `'${sheetName.replaceAll("'", "''")}'`
    : sheetName;
  return `${quoted}!$${column}$${firstRow}:$${column}$${lastRow}`;
}
