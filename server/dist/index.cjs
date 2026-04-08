var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// src/index.ts
var import_node_path4 = __toESM(require("path"), 1);
var import_node_http = __toESM(require("http"), 1);
var import_node_fs4 = __toESM(require("fs"), 1);
var import_node_os = __toESM(require("os"), 1);
var import_node_child_process3 = require("child_process");

// src/utils.ts
var import_node_child_process = require("child_process");
var import_node_fs = __toESM(require("fs"), 1);
var import_node_path = __toESM(require("path"), 1);
function isString(x) {
  return typeof x === "string";
}
function parseQuery(query) {
  query = decodeURIComponent(query.trim());
  const [_, queryString] = query.split("?", 2);
  const params = queryString.split("&");
  const result = {};
  for (const param of params) {
    const [key, value] = param.split("=");
    result[key] = value;
  }
  return result;
}
function readSparFromAntennaArraySingleFreq(cwd) {
  var _a, _b;
  const resultsDir = import_node_path.default.join(cwd, "Results");
  const cpuTarPath = import_node_path.default.join(resultsDir, "Cpu_0.tar.gz");
  if (!import_node_fs.default.existsSync(cpuTarPath)) {
    return { ok: false, error: `Cpu_0.tar.gz \u4E0D\u5B58\u5728: ${cpuTarPath}` };
  }
  const tarResult = (0, import_node_child_process.spawnSync)("tar", ["-zxvf", "Cpu_0.tar.gz"], {
    cwd: resultsDir,
    encoding: "utf-8"
  });
  if (tarResult.status !== 0) {
    return { ok: false, error: `\u89E3\u538B\u5931\u8D25: ${tarResult.stderr || ((_a = tarResult.error) == null ? void 0 : _a.message) || "unknown"}` };
  }
  const cpuDir = import_node_path.default.join(resultsDir, "Cpu_0");
  if (!import_node_fs.default.existsSync(cpuDir)) {
    return { ok: false, error: `\u89E3\u538B\u540E Cpu_0 \u76EE\u5F55\u4E0D\u5B58\u5728: ${cpuDir}` };
  }
  const files = import_node_fs.default.readdirSync(cpuDir);
  const domainFile = files.find((f) => f.endsWith(".domain"));
  if (!domainFile) {
    return { ok: false, error: `Cpu_0 \u4E0B\u672A\u627E\u5230 .domain \u6587\u4EF6: ${cpuDir}` };
  }
  const name = domainFile.replace(/\.domain$/, "");
  const mergeResult = (0, import_node_child_process.spawnSync)("merge_sol", ["-n", name, "--spar"], {
    cwd: cpuDir,
    encoding: "utf-8"
  });
  if (mergeResult.status !== 0) {
    return { ok: false, error: `merge_sol \u5931\u8D25: ${mergeResult.stderr || ((_b = mergeResult.error) == null ? void 0 : _b.message) || "unknown"}` };
  }
  const sparPath = import_node_path.default.join(cpuDir, `${name}.spar`);
  if (!import_node_fs.default.existsSync(sparPath)) {
    return { ok: false, error: `merge \u540E\u672A\u751F\u6210 .spar \u6587\u4EF6: ${sparPath}` };
  }
  try {
    const content = import_node_fs.default.readFileSync(sparPath, "utf-8");
    return { ok: true, content };
  } catch (e) {
    return { ok: false, error: `\u8BFB\u53D6 .spar \u5931\u8D25: ${(e == null ? void 0 : e.message) || e}` };
  }
}
function spawnHduFem({ name, frequency, cwd }) {
  return (0, import_node_child_process.spawn)("hdfem", ["-n", name, "-f", String(frequency)], {
    cwd,
    env: process.env
    // 继承所有环境变量
  });
}
async function runHdfemPsFull({ name, frequency, tolerance, cwd }, onData, onError) {
  return new Promise((resolve, reject) => {
    try {
      const script = `#!/bin/bash
cd "${cwd.replace(/"/g, '\\"')}" || exit 1

echo "[Step 1 -m 0] \u5F00\u59CB\u6267\u884C\u9884\u5904\u7406..."
hdfem_ps -n "${name.replace(/"/g, '\\"')}" -f "${String(frequency)}" -t "${String(tolerance)}" -m 0 || exit 1
echo "[Step 1 -m 0] \u9884\u5904\u7406\u5B8C\u6210"

# \u7B49\u5F85\u5E76\u6E05\u7406 MPI \u8D44\u6E90
# \u4F7F\u7528 unset \u6E05\u9664\u53EF\u80FD\u6B8B\u7559\u7684 MPI \u73AF\u5883\u53D8\u91CF
unset PMI_RANK PMI_SIZE PMI_ID PMI_FD PMI_JOBID
unset I_MPI_PMI_LIBRARY I_MPI_HYDRA_BOOTSTRAP
# \u786E\u4FDD\u8FDB\u7A0B\u5B8C\u5168\u9000\u51FA
wait
sleep 2

echo "[Step 2 -m 2] \u5F00\u59CB\u6267\u884C\u6C42\u89E3..."
# \u518D\u6B21\u6E05\u9664\u73AF\u5883\u53D8\u91CF\uFF0C\u786E\u4FDD\u5E72\u51C0\u7684\u73AF\u5883
unset PMI_RANK PMI_SIZE PMI_ID PMI_FD PMI_JOBID
hdfem_ps -n "${name.replace(/"/g, '\\"')}" -f "${String(frequency)}" -t "${String(tolerance)}" -m 2 || exit 1
echo "[Step 2 -m 2] \u6C42\u89E3\u5B8C\u6210"
`;
      const scriptPath = `/tmp/hdfem_ps_${Date.now()}_${Math.random().toString(36).substring(7)}.sh`;
      try {
        import_node_fs.default.writeFileSync(scriptPath, script, { mode: 493 });
      } catch (writeError) {
        const err = new Error(`\u65E0\u6CD5\u521B\u5EFA\u811A\u672C\u6587\u4EF6: ${writeError.message}`);
        onData(Buffer.from(`[ERROR] ${err.message}
`));
        onError(err);
        reject(err);
        return;
      }
      const childProcess = (0, import_node_child_process.spawn)("/bin/bash", [scriptPath], {
        cwd: process.cwd(),
        env: process.env,
        stdio: ["ignore", "pipe", "pipe"]
      });
      let currentStep = "[Step 1 -m 0]";
      let buffer = "";
      const processOutput = (data, _isStderr) => {
        buffer += data.toString();
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (line.includes("[Step 1 -m 0]")) {
            currentStep = "[Step 1 -m 0]";
            onData(Buffer.from(`${line}
`));
          } else if (line.includes("[Step 2 -m 2]")) {
            currentStep = "[Step 2 -m 2]";
            onData(Buffer.from(`${line}
`));
          } else if (line.trim()) {
            onData(Buffer.from(`${currentStep} ${line}
`));
          }
        }
      };
      childProcess.stdout.on("data", (data) => {
        processOutput(data, false);
      });
      childProcess.stderr.on("data", (data) => {
        processOutput(data, true);
      });
      childProcess.on("close", (code) => {
        if (buffer.trim()) {
          const lines = buffer.split("\n");
          for (const line of lines) {
            if (line.trim()) {
              onData(Buffer.from(`${currentStep} ${line}
`));
            }
          }
        }
        try {
          import_node_fs.default.unlinkSync(scriptPath);
        } catch (e) {
        }
        if (code !== 0) {
          const errorMsg = `hdfem_ps \u6267\u884C\u5931\u8D25\uFF0C\u9000\u51FA\u7801: ${code}`;
          onData(Buffer.from(`[ERROR] ${errorMsg}
`));
          const error = new Error(errorMsg);
          onError(error);
          reject(error);
          return;
        }
        resolve();
      });
      childProcess.on("error", (error) => {
        if (buffer.trim()) {
          const lines = buffer.split("\n");
          for (const line of lines) {
            if (line.trim()) {
              onData(Buffer.from(`${currentStep} ${line}
`));
            }
          }
        }
        try {
          import_node_fs.default.unlinkSync(scriptPath);
        } catch (e) {
        }
        const errorMsg = `hdfem_ps \u6267\u884C\u9519\u8BEF: ${error.message}`;
        onData(Buffer.from(`[ERROR] ${errorMsg}
`));
        const err = new Error(errorMsg);
        onError(err);
        reject(err);
      });
    } catch (error) {
      const errorMsg = `\u6267\u884C\u8FC7\u7A0B\u4E2D\u53D1\u751F\u9519\u8BEF: ${error.message}`;
      onData(Buffer.from(`[ERROR] ${errorMsg}
`));
      const err = new Error(errorMsg);
      onError(err);
      reject(err);
    }
  });
}
function readGrpFile(grpFilePath) {
  try {
    const content = import_node_fs.default.readFileSync(grpFilePath, "utf-8");
    const lines = content.trim().split(/\r?\n/);
    if (lines.length === 0) {
      throw new Error("grp \u6587\u4EF6\u4E3A\u7A7A");
    }
    const firstLine = lines[0].trim();
    const parts = firstLine.split(/\s+/);
    if (parts.length === 0) {
      throw new Error("grp \u6587\u4EF6\u7B2C\u4E00\u884C\u683C\u5F0F\u9519\u8BEF");
    }
    const count = parseInt(parts[parts.length - 1], 10);
    if (isNaN(count)) {
      throw new Error("\u65E0\u6CD5\u4ECE grp \u6587\u4EF6\u8BFB\u53D6\u5B50\u7F51\u683C\u6570\u91CF");
    }
    return count;
  } catch (error) {
    throw new Error(`\u8BFB\u53D6 grp \u6587\u4EF6\u5931\u8D25: ${error}`);
  }
}
function spawnHammer(params, cwd) {
  return new Promise((resolve, reject) => {
    const { name, type, metisCount, gridX, gridY, gridZ, axisParams } = params;
    const blockName = `${name}_block0`;
    let args = [blockName];
    switch (type) {
      case "object":
        args.push("object");
        break;
      case "metis":
        if (!metisCount) {
          reject(new Error("METIS \u5212\u5206\u9700\u8981\u6307\u5B9A\u6570\u91CF"));
          return;
        }
        args.push(String(metisCount));
        break;
      case "grid":
        if (!gridX || !gridY || !gridZ) {
          reject(new Error("grid \u5212\u5206\u9700\u8981\u6307\u5B9A x, y, z \u4E09\u4E2A\u6570\u5B57"));
          return;
        }
        args.push("grid", String(gridX), String(gridY), String(gridZ));
        break;
      case "axis":
        if (!axisParams || axisParams.length === 0) {
          reject(new Error("axis \u5212\u5206\u9700\u8981\u6307\u5B9A\u81F3\u5C11\u4E00\u4E2A\u5750\u6807\u8F74\u53C2\u6570"));
          return;
        }
        args.push("axis");
        for (const axisParam of axisParams) {
          args.push(
            axisParam.axis,
            String(axisParam.count),
            ...axisParam.positions.map(String)
          );
        }
        break;
    }
    const command = `HAMMER ${args.join(" ")}`;
    console.log("=".repeat(60));
    console.log("\u6267\u884C HAMMER \u547D\u4EE4:");
    console.log(`  \u5DE5\u4F5C\u76EE\u5F55: ${cwd}`);
    console.log(`  \u547D\u4EE4: ${command}`);
    console.log(`  \u5B8C\u6574\u547D\u4EE4: cd ${cwd} && ${command}`);
    console.log("=".repeat(60));
    const childProcess = (0, import_node_child_process.spawn)("HAMMER", args, {
      cwd,
      stdio: "inherit",
      env: process.env
      // 继承所有环境变量
    });
    childProcess.on("close", (code) => {
      const files = import_node_fs.default.readdirSync(cwd);
      const partitionPattern = new RegExp(`^${blockName}_partition\\d+\\.`);
      const partitionFiles = files.filter((file) => partitionPattern.test(file));
      console.log(`HAMMER \u6267\u884C\u5B8C\u6210\uFF0C\u9000\u51FA\u7801: ${code}`);
      console.log(`\u5DE5\u4F5C\u76EE\u5F55\u4E2D\u7684\u6587\u4EF6\u603B\u6570: ${files.length}`);
      console.log(`\u627E\u5230\u7684 partition \u6587\u4EF6: ${partitionFiles.join(", ")}`);
      if (partitionFiles.length > 0) {
        console.log(
          `HAMMER \u547D\u4EE4\u6267\u884C\u6210\u529F (\u9000\u51FA\u7801: ${code}, \u5DF2\u751F\u6210 ${partitionFiles.length} \u4E2A partition \u6587\u4EF6)`
        );
        resolve();
      } else if (code === 0) {
        console.log(`HAMMER \u547D\u4EE4\u6267\u884C\u6210\u529F (\u9000\u51FA\u7801: ${code})`);
        resolve();
      } else {
        const errorMsg = `HAMMER \u547D\u4EE4\u6267\u884C\u5931\u8D25\uFF0C\u9000\u51FA\u7801: ${code}
\u5DE5\u4F5C\u76EE\u5F55: ${cwd}
\u547D\u4EE4: ${command}
\u672A\u627E\u5230 partition \u6587\u4EF6
\u76EE\u5F55\u4E2D\u7684\u6587\u4EF6: ${files.slice(0, 10).join(", ")}...`;
        console.error(errorMsg);
        reject(new Error(errorMsg));
      }
    });
    childProcess.on("error", (error) => {
      const errorMsg = `HAMMER \u547D\u4EE4\u6267\u884C\u9519\u8BEF: ${error.message}
\u5DE5\u4F5C\u76EE\u5F55: ${cwd}
\u547D\u4EE4: ${command}`;
      console.error(errorMsg);
      reject(new Error(errorMsg));
    });
  });
}
function movePartitionFiles(cwd, name, partitionCount) {
  const blockName = `${name}_block0`;
  const partitionDir = import_node_path.default.join(cwd, "partitions");
  if (!import_node_fs.default.existsSync(partitionDir)) {
    import_node_fs.default.mkdirSync(partitionDir, { recursive: true });
  }
  let partitionGroupIndex = 0;
  while (import_node_fs.default.existsSync(import_node_path.default.join(partitionDir, `partition${partitionGroupIndex}`))) {
    partitionGroupIndex++;
  }
  const partitionGroupDir = import_node_path.default.join(partitionDir, `partition${partitionGroupIndex}`);
  import_node_fs.default.mkdirSync(partitionGroupDir, { recursive: true });
  console.log(`\u521B\u5EFA\u672C\u6B21\u5212\u5206\u6587\u4EF6\u5939: ${partitionGroupDir}`);
  const files = import_node_fs.default.readdirSync(cwd);
  console.log(`\u5F00\u59CB\u626B\u63CF partition \u6587\u4EF6\uFF0C\u5DE5\u4F5C\u76EE\u5F55: ${cwd}`);
  console.log(`\u76EE\u5F55\u4E2D\u7684\u6587\u4EF6\u603B\u6570: ${files.length}`);
  console.log(`\u67E5\u627E\u6A21\u5F0F: ${blockName}_partition(\u6570\u5B57).(\u6269\u5C55\u540D)`);
  const partitionIndexSet = /* @__PURE__ */ new Set();
  const partitionPattern = new RegExp(`^${blockName}_partition(\\d+)\\.(.+)$`);
  files.forEach((file) => {
    const match = file.match(partitionPattern);
    if (match) {
      const index = parseInt(match[1], 10);
      const ext = match[2];
      console.log(`  \u5339\u914D\u5230\u6587\u4EF6: ${file} -> partition${index}.${ext}`);
      partitionIndexSet.add(index);
    }
  });
  const partitionIndexes = Array.from(partitionIndexSet).sort((a, b) => a - b);
  const actualCount = partitionIndexes.length;
  console.log(
    `\u627E\u5230 ${actualCount} \u4E2A partition\uFF0C\u7D22\u5F15: ${partitionIndexes.join(", ")}`
  );
  if (actualCount === 0) {
    console.warn(`\u8B66\u544A: \u672A\u627E\u5230\u4EFB\u4F55 partition \u6587\u4EF6\uFF01`);
    console.warn(`\u76EE\u5F55\u4E2D\u7684\u6587\u4EF6\u5217\u8868: ${files.slice(0, 20).join(", ")}`);
    return { partitionDir, actualCount: 0, partitionGroupDir };
  }
  let totalMoved = 0;
  for (const index of partitionIndexes) {
    const partitionFilePattern = new RegExp(
      `^${blockName}_partition${index}\\.(.+)$`
    );
    for (const file of files) {
      const match = file.match(partitionFilePattern);
      if (match) {
        const sourcePath = import_node_path.default.join(cwd, file);
        const destPath = import_node_path.default.join(partitionGroupDir, file);
        if (!import_node_fs.default.existsSync(sourcePath)) {
          console.warn(`\u8B66\u544A: \u6E90\u6587\u4EF6\u4E0D\u5B58\u5728: ${sourcePath}`);
          continue;
        }
        console.log(`\u79FB\u52A8\u6587\u4EF6: ${file} -> ${import_node_path.default.relative(cwd, destPath)}`);
        import_node_fs.default.renameSync(sourcePath, destPath);
        totalMoved++;
      }
    }
  }
  console.log(`\u672C\u6B21\u5212\u5206\u5171\u79FB\u52A8\u4E86 ${totalMoved} \u4E2A\u6587\u4EF6\u5230 ${partitionGroupDir}`);
  return { partitionDir, actualCount, partitionGroupDir };
}
function parseNodeFileBounds(nodeFilePath) {
  try {
    const content = import_node_fs.default.readFileSync(nodeFilePath, "utf-8");
    const lines = content.trim().split(/\r?\n/);
    if (lines.length < 4) {
      throw new Error("node \u6587\u4EF6\u683C\u5F0F\u9519\u8BEF\uFF1A\u884C\u6570\u4E0D\u8DB3");
    }
    let xMin = Infinity;
    let xMax = -Infinity;
    let yMin = Infinity;
    let yMax = -Infinity;
    let zMin = Infinity;
    let zMax = -Infinity;
    for (let i = 2; i < lines.length; i += 2) {
      if (i + 1 >= lines.length) break;
      const coordLine = lines[i + 1].trim();
      if (!coordLine) continue;
      const parts = coordLine.split(/\s+/).filter((p) => p.length > 0);
      if (parts.length < 3) continue;
      const coords = [];
      for (const part of parts) {
        const num = parseFloat(part);
        if (!isNaN(num)) {
          coords.push(num);
          if (coords.length >= 3) break;
        }
      }
      if (coords.length < 3) continue;
      const x = coords[0];
      const y = coords[1];
      const z = coords[2];
      xMin = Math.min(xMin, x);
      xMax = Math.max(xMax, x);
      yMin = Math.min(yMin, y);
      yMax = Math.max(yMax, y);
      zMin = Math.min(zMin, z);
      zMax = Math.max(zMax, z);
    }
    if (xMin === Infinity || xMax === -Infinity || yMin === Infinity || yMax === -Infinity || zMin === Infinity || zMax === -Infinity) {
      throw new Error("\u65E0\u6CD5\u4ECE node \u6587\u4EF6\u89E3\u6790\u51FA\u6709\u6548\u7684\u5750\u6807");
    }
    return { xMin, xMax, yMin, yMax, zMin, zMax };
  } catch (error) {
    throw new Error(`\u89E3\u6790 node \u6587\u4EF6\u5931\u8D25: ${error}`);
  }
}

// src/frequency-sweep.ts
var import_node_fs2 = __toESM(require("fs"), 1);
var import_node_path2 = __toESM(require("path"), 1);
function frequencySweep({
  name,
  //项目名称
  cwd,
  //工作目录
  frequencyStart,
  //起始频率
  frequencyEnd,
  //结束频率
  step,
  //频率步长
  res
  //HTTP 响应对象
}) {
  const outputFile = import_node_path2.default.join(cwd, `${name}_sweep.spar`);
  if (import_node_fs2.default.existsSync(outputFile)) {
    import_node_fs2.default.rmSync(outputFile);
  }
  const processData = [];
  let index = 0;
  let freq = frequencyStart;
  const errorHandler = (data) => {
    res.statusCode = 400;
    res.end(data);
  };
  function doSpawn() {
    if (freq > frequencyEnd) {
      res.write(`Frequency sweep completed.
${processData.join("")}`);
      res.end();
    } else {
      const process2 = spawnHduFem({ name, frequency: String(freq), cwd });
      process2.stdout.on("data", (data) => {
        res.write(data);
      });
      process2.stderr.on("data", errorHandler);
      process2.stdout.on("error", errorHandler);
      process2.stdout.on("end", () => {
        processData[index] = "";
        const sparFile = import_node_path2.default.join(cwd, `${name}_block0.spar`);
        if (import_node_fs2.default.existsSync(sparFile)) {
          const lines = import_node_fs2.default.readFileSync(sparFile, "utf-8").split(/\r?\n/g);
          for (let i = 0; i < lines.length; i++) {
            const values = lines[i].trim().split(/\s+/);
            if (i === 0) {
              processData[index] += values[0];
            } else if (values.length >= 4) {
              const otherValues = values.slice(2).join(" ");
              processData[index] += ` ${otherValues}`;
            }
          }
          processData[index] += "\n";
          res.write(`Processed data written to ${outputFile}`);
        } else {
          res.write(`Warning: ${sparFile} not found for frequency ${freq} MHz`);
        }
        index++;
        freq += step;
        doSpawn();
      });
    }
  }
  doSpawn();
}

// src/hdfem-ps-frequency-sweep.ts
var import_node_child_process2 = require("child_process");
var import_node_path3 = __toESM(require("path"), 1);
var import_node_fs3 = __toESM(require("fs"), 1);
function getScriptPath() {
  try {
    if (typeof __dirname !== "undefined") {
      const distPath = import_node_path3.default.resolve(__dirname, "hdfem_ps_frequency_sweep_driver_multithread.py");
      if (import_node_fs3.default.existsSync(distPath)) {
        return distPath;
      }
    }
  } catch {
  }
  const possiblePaths = [
    import_node_path3.default.resolve(process.cwd(), "server/src/hdfem_ps_frequency_sweep_driver_multithread.py"),
    import_node_path3.default.resolve(process.cwd(), "src/hdfem_ps_frequency_sweep_driver_multithread.py"),
    import_node_path3.default.resolve(process.cwd(), "server/dist/hdfem_ps_frequency_sweep_driver_multithread.py"),
    import_node_path3.default.resolve(process.cwd(), "dist/hdfem_ps_frequency_sweep_driver_multithread.py")
  ];
  for (const scriptPath of possiblePaths) {
    if (import_node_fs3.default.existsSync(scriptPath)) {
      return scriptPath;
    }
  }
  return possiblePaths[0];
}
function hdfemPsFrequencySweep({
  name,
  cwd,
  frequencyStart,
  frequencyEnd,
  step,
  tolerance,
  numThreads,
  res
}) {
  const scriptPath = getScriptPath();
  if (!import_node_fs3.default.existsSync(scriptPath)) {
    res.statusCode = 400;
    res.end(`Python script not found: ${scriptPath}`);
    return;
  }
  if (!import_node_fs3.default.existsSync(cwd)) {
    res.statusCode = 400;
    res.end(`Working directory not found: ${cwd}`);
    return;
  }
  const exePath = "/usr/local/bin/hdfem_ps";
  const args = [
    scriptPath,
    "-e",
    exePath,
    "--start-freq",
    String(frequencyStart),
    "--end-freq",
    String(frequencyEnd),
    "-p",
    name,
    "-w",
    "./",
    "-s",
    String(step),
    "-t",
    String(tolerance),
    "--num-threads",
    String(numThreads || 1),
    "--store-results"
  ];
  console.log("[hdfemPsFrequencySweep] \u53C2\u6570:");
  console.log("  name:", name);
  console.log("  cwd:", cwd);
  console.log("  frequencyStart:", frequencyStart);
  console.log("  frequencyEnd:", frequencyEnd);
  console.log("  step:", step);
  console.log("  tolerance:", tolerance);
  console.log("  scriptPath:", scriptPath);
  console.log("  \u5B8C\u6574\u547D\u4EE4: cd", cwd, "&& python3", args.join(" "));
  const errorHandler = (data) => {
    res.statusCode = 400;
    res.end(data.toString());
  };
  const pythonProcess = (0, import_node_child_process2.spawn)("python3", args, {
    cwd,
    env: {
      ...process.env,
      PYTHONUNBUFFERED: "1"
    }
  });
  pythonProcess.stdout.on("data", (data) => {
    res.write(data);
  });
  let stderrOutput = "";
  pythonProcess.stderr.on("data", (data) => {
    const errorText = data.toString();
    stderrOutput += errorText;
    res.write(Buffer.from(`[ERROR] `));
    res.write(data);
  });
  pythonProcess.on("close", (code) => {
    if (code !== 0) {
      console.error(`[hdfemPsFrequencySweep] Python script exited with code ${code}`);
      console.error(`[hdfemPsFrequencySweep] STDERR output:`, stderrOutput);
      res.statusCode = 400;
      res.end(`Python script exited with code ${code}
${stderrOutput}`);
      return;
    }
    res.end();
  });
  pythonProcess.on("error", (error) => {
    console.error(`[hdfemPsFrequencySweep] Failed to start Python script:`, error);
    console.error(`[hdfemPsFrequencySweep] Script path: ${scriptPath}`);
    console.error(`[hdfemPsFrequencySweep] Working directory: ${cwd}`);
    errorHandler(new Error(`Failed to start Python script: ${error.message}`));
  });
}

// src/index.ts
var ExecApiUrlPrefix = "/exec";
var PlotApiUrlPrefix = "/plot";
var HammerApiUrlPrefix = "/hammer";
var ReadPartitionApiUrlPrefix = "/read-partition";
var GetNodeBoundsApiUrlPrefix = "/get-node-bounds";
var ReadSparApiUrlPrefix = "/read-spar";
var N2fFrequenciesApiUrlPrefix = "/n2f-frequencies";
var RunN2fApiUrlPrefix = "/run-n2f";
var ReadN2fApApiUrlPrefix = "/read-n2f-ap";
var SldMeshViewApiUrlPrefix = "/sld-mesh-view";
var SldMeshBundleApiUrlPrefix = "/sld-mesh-bundle";
var sldMeshBundles = /* @__PURE__ */ new Map();
function parseSweepFrequencies(sparContent) {
  var _a;
  const lines = sparContent.split(/\r?\n/);
  const frequencies = [];
  let i = 0;
  while (i < lines.length) {
    const line = (_a = lines[i]) == null ? void 0 : _a.trim();
    if (!line) {
      i += 1;
      continue;
    }
    const parts = line.split(/\s+/);
    if (parts.length < 2) {
      i += 1;
      continue;
    }
    const frequency = Number(parts[0]);
    const domainCount = Number(parts[1]);
    if (Number.isNaN(frequency) || Number.isNaN(domainCount)) {
      i += 1;
      continue;
    }
    frequencies.push(frequency);
    i += 1 + Math.max(0, domainCount);
  }
  return frequencies;
}
function guessMime(filePath) {
  const ext = import_node_path4.default.extname(filePath).toLowerCase();
  if (ext === ".html") return "text/html; charset=utf-8";
  if (ext === ".js") return "text/javascript; charset=utf-8";
  if (ext === ".json") return "application/json; charset=utf-8";
  if (ext === ".css") return "text/css; charset=utf-8";
  if (ext === ".txt") return "text/plain; charset=utf-8";
  return "application/octet-stream";
}
function cleanupOldBundles(maxAgeMs = 30 * 60 * 1e3) {
  const now = Date.now();
  for (const [token, info] of sldMeshBundles.entries()) {
    if (now - info.createdAt > maxAgeMs) {
      sldMeshBundles.delete(token);
      try {
        if (import_node_fs4.default.existsSync(info.dir)) import_node_fs4.default.rmSync(info.dir, { recursive: true, force: true });
      } catch (_) {
      }
    }
  }
}
var app = import_node_http.default.createServer(async (req, res) => {
  console.log("req.url", req.url);
  try {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "X-Requested-With,Content-Type"
    );
    res.setHeader("Access-Control-Allow-Methods", "PUT,POST,GET,DELETE,OPTIONS");
    const url = req.url;
    const testFilePath = import_node_path4.default.resolve(process.cwd(), "../../test");
    if (url.startsWith(SldMeshBundleApiUrlPrefix)) {
      try {
        cleanupOldBundles();
        const u = new URL(url, "http://localhost");
        const parts = u.pathname.split("/").filter(Boolean);
        const token = parts[1];
        const rel = decodeURIComponent(parts.slice(2).join("/") || "index.html");
        if (!token || rel.includes("..") || rel.startsWith("/")) {
          res.statusCode = 400;
          res.end("bad bundle path");
          return;
        }
        const info = sldMeshBundles.get(token);
        if (!info) {
          res.statusCode = 404;
          res.end("bundle not found");
          return;
        }
        const abs = import_node_path4.default.join(info.dir, rel);
        if (!abs.startsWith(import_node_path4.default.resolve(info.dir))) {
          res.statusCode = 400;
          res.end("bad path");
          return;
        }
        if (!import_node_fs4.default.existsSync(abs) || !import_node_fs4.default.statSync(abs).isFile()) {
          res.statusCode = 404;
          res.end("file not found");
          return;
        }
        res.setHeader("Content-Type", guessMime(abs));
        res.end(import_node_fs4.default.readFileSync(abs));
        return;
      } catch (e) {
        res.statusCode = 500;
        res.end((e == null ? void 0 : e.message) || "bundle serve error");
        return;
      }
    }
    if (url.startsWith(ExecApiUrlPrefix)) {
      const simulationParams = parseQuery(url);
      simulationParams.frequencyStart = +simulationParams.frequencyStart;
      simulationParams.frequencyEnd = +simulationParams.frequencyEnd;
      simulationParams.step = +simulationParams.step;
      simulationParams.deviation = +simulationParams.deviation;
      const { name, frequencyStart, frequencyEnd, dirname, step, method, deviation } = simulationParams;
      res.setHeader("Content-Type", "text/plain");
      res.setHeader("Transfer-Encoding", "chunked");
      if (!isString(dirname)) {
        res.statusCode = 400;
        res.end("dirname is required");
        return;
      }
      if (!name || !frequencyStart || !deviation) {
        res.statusCode = 400;
        res.end("\u7F3A\u5C11\u5FC5\u8981\u53C2\u6570: name, frequencyStart, deviation \u90FD\u662F\u5FC5\u9700\u7684");
        return;
      }
      const cwd = import_node_path4.default.resolve(testFilePath, dirname);
      const isAntennaArrayMode = /_\d+x\d+$/.test(dirname);
      if (isAntennaArrayMode) {
        const tolerance = String(deviation);
        if (frequencyEnd) {
          const numThreads = parseInt(process.env.HDFEM_PS_THREADS || "4", 10);
          hdfemPsFrequencySweep({
            name,
            dirname,
            cwd,
            frequencyStart,
            frequencyEnd,
            step: step || 100,
            tolerance: +tolerance,
            numThreads,
            res
          });
        } else {
          runHdfemPsFull(
            { name, frequency: String(frequencyStart), tolerance, cwd },
            (data) => res.write(data),
            (error) => {
              res.statusCode = 400;
              res.end(error.message);
            }
          ).then(() => {
            res.end();
          }).catch(() => {
          });
        }
      } else {
        if (frequencyEnd) {
          frequencySweep(Object.assign(simulationParams, { cwd, res, step }));
        } else {
          const process2 = spawnHduFem({ name, frequency: frequencyStart, cwd });
          process2.stdout.on("data", (data) => res.write(data));
          process2.stdout.on("end", () => res.end());
          const errorHandler = (data) => {
            res.statusCode = 400;
            res.end(data);
          };
          process2.stdout.on("error", errorHandler);
          process2.stderr.on("data", errorHandler);
        }
      }
    } else if (url.startsWith(PlotApiUrlPrefix)) {
      const params = parseQuery(url);
      const { name } = params;
      const cwd = import_node_path4.default.resolve(testFilePath, name);
    } else if (url.startsWith(HammerApiUrlPrefix)) {
      res.setHeader("Content-Type", "application/json");
      try {
        const params = parseQuery(url);
        const { name, dirname, type } = params;
        if (!isString(name) || !isString(dirname) || !isString(type)) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "\u7F3A\u5C11\u5FC5\u8981\u53C2\u6570" }));
          return;
        }
        const cwd = import_node_path4.default.resolve(testFilePath, dirname);
        if (!import_node_fs4.default.existsSync(cwd)) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "\u76EE\u5F55\u4E0D\u5B58\u5728" }));
          return;
        }
        let partitionCount = 0;
        const hammerParams = {
          name,
          dirname,
          type
        };
        if (type === "object") {
          const grpFilePath = import_node_path4.default.join(cwd, `${name}_block0.grp`);
          if (!import_node_fs4.default.existsSync(grpFilePath)) {
            res.statusCode = 400;
            res.end(
              JSON.stringify({
                error: `\u627E\u4E0D\u5230 .grp \u6587\u4EF6: ${grpFilePath}`
              })
            );
            return;
          }
          partitionCount = readGrpFile(grpFilePath);
        } else if (type === "metis") {
          const count = parseInt(params.metisCount || "0", 10);
          if (isNaN(count) || count <= 0) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: "METIS \u5212\u5206\u6570\u91CF\u65E0\u6548" }));
            return;
          }
          hammerParams.metisCount = count;
          partitionCount = count;
        } else if (type === "grid") {
          const x = parseInt(params.gridX || "0", 10);
          const y = parseInt(params.gridY || "0", 10);
          const z = parseInt(params.gridZ || "0", 10);
          if (isNaN(x) || isNaN(y) || isNaN(z) || x <= 0 || y <= 0 || z <= 0) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: "grid \u5212\u5206\u53C2\u6570\u65E0\u6548" }));
            return;
          }
          hammerParams.gridX = x;
          hammerParams.gridY = y;
          hammerParams.gridZ = z;
          partitionCount = x * y * z;
        } else if (type === "axis") {
          try {
            const axisParamsStr = params.axisParams;
            if (!axisParamsStr) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: "axis \u5212\u5206\u53C2\u6570\u7F3A\u5931" }));
              return;
            }
            const axisParams = JSON.parse(decodeURIComponent(axisParamsStr));
            if (!Array.isArray(axisParams)) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: "axis \u5212\u5206\u53C2\u6570\u683C\u5F0F\u9519\u8BEF" }));
              return;
            }
            hammerParams.axisParams = axisParams;
            partitionCount = axisParams.reduce((acc, param) => {
              return acc * (param.count + 1);
            }, 1);
          } catch (error) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: "axis \u5212\u5206\u53C2\u6570\u89E3\u6790\u5931\u8D25" }));
            return;
          }
        } else {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "\u4E0D\u652F\u6301\u7684\u5212\u5206\u7C7B\u578B" }));
          return;
        }
        await spawnHammer(hammerParams, cwd);
        const { partitionDir, actualCount, partitionGroupDir } = movePartitionFiles(cwd, name, partitionCount);
        res.end(
          JSON.stringify({
            success: true,
            partitionCount: actualCount,
            // 使用实际找到的数量
            partitionDir: import_node_path4.default.relative(testFilePath, partitionDir),
            partitionGroupDir: import_node_path4.default.relative(testFilePath, partitionGroupDir)
          })
        );
      } catch (error) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: error.message }));
      }
    } else if (url.startsWith(ReadPartitionApiUrlPrefix)) {
      res.setHeader("Content-Type", "application/json");
      try {
        const params = parseQuery(url);
        const { partitionGroupDir } = params;
        if (!isString(partitionGroupDir)) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "\u7F3A\u5C11\u5FC5\u8981\u53C2\u6570" }));
          return;
        }
        const fullPartitionGroupDir = import_node_path4.default.resolve(testFilePath, partitionGroupDir);
        if (!import_node_fs4.default.existsSync(fullPartitionGroupDir)) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "partition \u76EE\u5F55\u4E0D\u5B58\u5728" }));
          return;
        }
        const files = import_node_fs4.default.readdirSync(fullPartitionGroupDir);
        const fileData = [];
        console.log(`\u8BFB\u53D6 partition \u76EE\u5F55: ${fullPartitionGroupDir}`);
        console.log(`\u627E\u5230 ${files.length} \u4E2A\u6587\u4EF6/\u76EE\u5F55`);
        for (const file of files) {
          const filePath = import_node_path4.default.join(fullPartitionGroupDir, file);
          const stats = import_node_fs4.default.statSync(filePath);
          if (stats.isFile()) {
            const content = import_node_fs4.default.readFileSync(filePath, "utf-8");
            fileData.push({
              name: file,
              content
            });
            const lines = content.split("\n");
            const firstFewLines = lines.slice(0, 5).join("\n");
            const fileSize = content.length;
            console.log(`[DEBUG] \u8BFB\u53D6\u6587\u4EF6: ${file}`);
            console.log(`[DEBUG]   \u6587\u4EF6\u5927\u5C0F: ${fileSize} \u5B57\u7B26`);
            console.log(`[DEBUG]   \u884C\u6570: ${lines.length}`);
            console.log(`[DEBUG]   \u524D5\u884C\u5185\u5BB9:
${firstFewLines}`);
          }
        }
        console.log(`[DEBUG] \u5171\u8BFB\u53D6 ${fileData.length} \u4E2A\u6587\u4EF6`);
        console.log(`[DEBUG] \u6587\u4EF6\u5217\u8868: ${fileData.map((f) => f.name).join(", ")}`);
        res.end(JSON.stringify({ success: true, files: fileData }));
      } catch (error) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: error.message }));
      }
    } else if (url.startsWith(GetNodeBoundsApiUrlPrefix)) {
      try {
        res.setHeader("Content-Type", "application/json");
        const params = parseQuery(url);
        const { name, dirname } = params;
        if (!isString(name) || !isString(dirname)) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "\u7F3A\u5C11\u5FC5\u8981\u53C2\u6570 name \u6216 dirname" }));
          return;
        }
        const cwd = import_node_path4.default.resolve(testFilePath, dirname);
        const nodeFilePath = import_node_path4.default.join(cwd, `${name}_block0.node`);
        if (!import_node_fs4.default.existsSync(nodeFilePath)) {
          res.statusCode = 400;
          res.end(
            JSON.stringify({ error: `node \u6587\u4EF6\u4E0D\u5B58\u5728: ${nodeFilePath}` })
          );
          return;
        }
        const bounds = parseNodeFileBounds(nodeFilePath);
        res.end(JSON.stringify({ success: true, bounds }));
      } catch (error) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: error.message }));
      }
    } else if (url.startsWith(ReadSparApiUrlPrefix)) {
      try {
        res.setHeader("Content-Type", "text/plain");
        const params = parseQuery(url);
        const { name, dirname, singleFreq } = params;
        if (!isString(dirname)) {
          res.statusCode = 400;
          res.end("\u7F3A\u5C11\u5FC5\u8981\u53C2\u6570 dirname");
          return;
        }
        const cwd = import_node_path4.default.resolve(testFilePath, dirname);
        if (singleFreq === "1" || singleFreq === "true") {
          const result = readSparFromAntennaArraySingleFreq(cwd);
          if (!result.ok) {
            res.statusCode = 404;
            res.end(result.error);
            return;
          }
          res.end(result.content);
          return;
        }
        if (!isString(name)) {
          res.statusCode = 400;
          res.end("\u626B\u9891\u6A21\u5F0F\u7F3A\u5C11\u5FC5\u8981\u53C2\u6570 name");
          return;
        }
        const sparFilePath = import_node_path4.default.join(cwd, `${name}_sweep.spar`);
        if (!import_node_fs4.default.existsSync(sparFilePath)) {
          res.statusCode = 404;
          res.end(`\u6587\u4EF6\u4E0D\u5B58\u5728: ${sparFilePath}`);
          return;
        }
        const content = import_node_fs4.default.readFileSync(sparFilePath, "utf-8");
        res.end(content);
      } catch (error) {
        res.statusCode = 400;
        res.end(error.message || "\u8BFB\u53D6\u6587\u4EF6\u5931\u8D25");
      }
    } else if (url.startsWith(N2fFrequenciesApiUrlPrefix)) {
      res.setHeader("Content-Type", "application/json");
      try {
        const params = parseQuery(url);
        const { name, dirname } = params;
        if (!isString(name) || !isString(dirname)) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "\u7F3A\u5C11\u5FC5\u8981\u53C2\u6570 name \u6216 dirname" }));
          return;
        }
        const cwd = import_node_path4.default.resolve(testFilePath, dirname);
        const resultFilesDir = import_node_path4.default.join(cwd, "result_files");
        if (!import_node_fs4.default.existsSync(resultFilesDir)) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: `\u76EE\u5F55\u4E0D\u5B58\u5728: ${resultFilesDir}` }));
          return;
        }
        const entries = import_node_fs4.default.readdirSync(resultFilesDir, { withFileTypes: true });
        const folderIndexes = entries.filter((entry) => entry.isDirectory()).map((entry) => {
          const m = entry.name.match(/^freq_(\d+)$/);
          return m ? Number(m[1]) : -1;
        }).filter((idx) => idx > 0).sort((a, b) => a - b);
        const sweepPath = import_node_path4.default.join(cwd, `${name}_sweep.spar`);
        let sweepFrequencies = [];
        if (import_node_fs4.default.existsSync(sweepPath)) {
          sweepFrequencies = parseSweepFrequencies(import_node_fs4.default.readFileSync(sweepPath, "utf-8"));
        }
        const frequencies = folderIndexes.map((idx) => ({
          index: idx,
          folder: `freq_${idx}`,
          frequency: sweepFrequencies[idx - 1] ?? null
        }));
        res.end(JSON.stringify({ success: true, frequencies }));
      } catch (error) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: error.message || "\u8BFB\u53D6 n2f \u9891\u70B9\u5931\u8D25" }));
      }
    } else if (url.startsWith(RunN2fApiUrlPrefix)) {
      res.setHeader("Content-Type", "application/json");
      try {
        const params = parseQuery(url);
        const { name, dirname, freqIndex } = params;
        if (!isString(name) || !isString(dirname) || !isString(freqIndex)) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "\u7F3A\u5C11\u5FC5\u8981\u53C2\u6570 name / dirname / freqIndex" }));
          return;
        }
        const indexNum = Number(freqIndex);
        if (!Number.isInteger(indexNum) || indexNum <= 0) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "freqIndex \u5FC5\u987B\u662F\u6B63\u6574\u6570" }));
          return;
        }
        const cwd = import_node_path4.default.resolve(testFilePath, dirname);
        const resultDir = import_node_path4.default.join(cwd, "result_files", `freq_${indexNum}`);
        if (!import_node_fs4.default.existsSync(resultDir)) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: `\u9891\u70B9\u76EE\u5F55\u4E0D\u5B58\u5728: ${resultDir}` }));
          return;
        }
        const sweepPath = import_node_path4.default.join(cwd, `${name}_sweep.spar`);
        if (!import_node_fs4.default.existsSync(sweepPath)) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: `\u626B\u9891\u7ED3\u679C\u4E0D\u5B58\u5728: ${sweepPath}` }));
          return;
        }
        const sweepFrequencies = parseSweepFrequencies(import_node_fs4.default.readFileSync(sweepPath, "utf-8"));
        const selectedFrequency = sweepFrequencies[indexNum - 1];
        if (selectedFrequency == null) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: `freq_${indexNum} \u672A\u627E\u5230\u5BF9\u5E94\u9891\u7387` }));
          return;
        }
        const args = [
          name,
          String(selectedFrequency),
          "0",
          "0",
          "0",
          "180",
          "4",
          "0"
        ];
        const child = (0, import_node_child_process3.spawn)("hdfem_ps_n2f", args, { cwd: resultDir, env: process.env });
        let stdout = "";
        let stderr = "";
        child.stdout.on("data", (chunk) => {
          stdout += chunk.toString();
        });
        child.stderr.on("data", (chunk) => {
          stderr += chunk.toString();
        });
        child.on("error", (error) => {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: `\u542F\u52A8 hdfem_ps_n2f \u5931\u8D25: ${error.message}` }));
        });
        child.on("close", (code) => {
          const combinedOutput = `${stdout}
${stderr}`.trim();
          const lowerOutput = combinedOutput.toLowerCase();
          const hasPowerMarkers = lowerOutput.includes("total power") || lowerOutput.includes("average power");
          const hasRealWarningMarkers = lowerOutput.includes("warning") || lowerOutput.includes("warn:");
          if (code !== 0 && hasPowerMarkers) {
            res.end(
              JSON.stringify({
                success: true,
                warning: hasRealWarningMarkers ? `hdfem_ps_n2f \u9000\u51FA\u7801 ${code}\uFF0C\u65E5\u5FD7\u4E2D\u542B warning` : void 0,
                frequency: selectedFrequency,
                freqIndex: indexNum,
                output: combinedOutput
              })
            );
            return;
          }
          if (code !== 0) {
            res.statusCode = 400;
            res.end(
              JSON.stringify({
                error: `hdfem_ps_n2f \u9000\u51FA\u7801 ${code}`,
                output: combinedOutput
              })
            );
            return;
          }
          res.end(
            JSON.stringify({
              success: true,
              frequency: selectedFrequency,
              freqIndex: indexNum,
              output: combinedOutput
            })
          );
        });
      } catch (error) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: error.message || "\u6267\u884C n2f \u5931\u8D25" }));
      }
    } else if (url.startsWith(ReadN2fApApiUrlPrefix)) {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      try {
        const params = parseQuery(url);
        const { name, dirname, freqIndex } = params;
        if (!isString(name) || !isString(dirname) || !isString(freqIndex)) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "\u7F3A\u5C11\u5FC5\u8981\u53C2\u6570 name / dirname / freqIndex" }));
          return;
        }
        const indexNum = Number(freqIndex);
        if (!Number.isInteger(indexNum) || indexNum <= 0) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "freqIndex \u5FC5\u987B\u662F\u6B63\u6574\u6570" }));
          return;
        }
        const cwd = import_node_path4.default.resolve(testFilePath, dirname);
        const resultDir = import_node_path4.default.join(cwd, "result_files", `freq_${indexNum}`);
        if (!import_node_fs4.default.existsSync(resultDir)) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: `\u9891\u70B9\u76EE\u5F55\u4E0D\u5B58\u5728: ${resultDir}` }));
          return;
        }
        const expectedApPath = import_node_path4.default.join(resultDir, `${name}.ap`);
        let apPath = expectedApPath;
        if (!import_node_fs4.default.existsSync(apPath)) {
          const apCandidates = import_node_fs4.default.readdirSync(resultDir).filter((f) => f.toLowerCase().endsWith(".ap"));
          if (apCandidates.length === 0) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: `\u672A\u627E\u5230 .ap \u6587\u4EF6: ${resultDir}` }));
            return;
          }
          apPath = import_node_path4.default.join(resultDir, apCandidates[0]);
        }
        const content = import_node_fs4.default.readFileSync(apPath, "utf-8");
        res.end(content);
      } catch (error) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: error.message || "\u8BFB\u53D6 n2f .ap \u5931\u8D25" }));
      }
    } else if (url.startsWith(SldMeshViewApiUrlPrefix)) {
      try {
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        const params = parseQuery(url);
        const { dirname, name, inputFile, domain } = params;
        if (!isString(dirname)) {
          res.statusCode = 400;
          res.end("\u7F3A\u5C11\u5FC5\u8981\u53C2\u6570 dirname");
          return;
        }
        const cwd = import_node_path4.default.resolve(testFilePath, dirname);
        if (!import_node_fs4.default.existsSync(cwd)) {
          res.statusCode = 404;
          res.end("\u76EE\u5F55\u4E0D\u5B58\u5728: " + dirname);
          return;
        }
        const hasBlockDirs = import_node_fs4.default.readdirSync(cwd, { withFileTypes: true }).some((d) => d.isDirectory() && d.name.toUpperCase().startsWith("BLOCK"));
        let target;
        if (hasBlockDirs) {
          target = cwd;
        } else if (isString(inputFile) && inputFile.trim()) {
          const raw = inputFile.trim();
          if (raw.endsWith(".grp")) {
            target = import_node_path4.default.join(cwd, raw);
            if (!import_node_fs4.default.existsSync(target)) {
              res.statusCode = 404;
              res.end(JSON.stringify({ error: "\u6587\u4EF6\u4E0D\u5B58\u5728: " + raw }));
              return;
            }
          } else {
            target = raw;
          }
        } else if (isString(name) && name.trim()) {
          target = name.trim();
        } else {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "\u8BF7\u63D0\u4F9B name\uFF08\u9879\u76EE\u540D\uFF09\u6216 inputFile\uFF08\u5982 xxx_block0.grp\uFF09" }));
          return;
        }
        const scriptPath = process.env.SLD_MESH_VIEW_SCRIPT || [
          // 典型：从 server/ 启动（pnpm -F server dev），cwd=.../web_change3/server
          import_node_path4.default.resolve(process.cwd(), "src/view_sld_mesh_v4.py"),
          // 从仓库根启动时的兜底
          import_node_path4.default.resolve(process.cwd(), "server/src/view_sld_mesh_v4.py"),
          import_node_path4.default.resolve(process.cwd(), "../server/src/view_sld_mesh_v4.py")
        ].find((p) => import_node_fs4.default.existsSync(p));
        if (!scriptPath || !import_node_fs4.default.existsSync(scriptPath)) {
          res.statusCode = 503;
          res.end(
            "SLD Mesh \u89C6\u56FE\u811A\u672C\u672A\u627E\u5230\u3002\u8BF7\u8BBE\u7F6E\u73AF\u5883\u53D8\u91CF SLD_MESH_VIEW_SCRIPT \u6216\u786E\u4FDD server/src/view_sld_mesh_v4.py \u5B58\u5728"
          );
          return;
        }
        cleanupOldBundles();
        const token = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
        const outDir = import_node_path4.default.join(import_node_os.default.tmpdir(), `sld_bundle_${token}`);
        const args = [scriptPath, target, "--out-dir", outDir, "--force"];
        const domainCandidates = [];
        if (isString(domain) && domain.trim()) {
          domainCandidates.push(domain.trim());
        }
        if (isString(name) && name.trim()) {
          const n = name.trim();
          domainCandidates.push(`${n}.domain`);
          domainCandidates.push(`${n.replace(/_\\d+x\\d+$/, "")}.domain`);
        }
        if (dirname.includes("_")) {
          domainCandidates.push(`${dirname.split("_")[0]}.domain`);
        }
        domainCandidates.push(`${dirname.replace(/_\\d+x\\d+$/, "")}.domain`);
        const domRel = domainCandidates.find((d) => import_node_fs4.default.existsSync(import_node_path4.default.isAbsolute(d) ? d : import_node_path4.default.join(cwd, d)));
        if (domRel) {
          const domPath = import_node_path4.default.isAbsolute(domRel) ? domRel : import_node_path4.default.join(cwd, domRel);
          args.push("--domain", domPath);
        }
        const child = (0, import_node_child_process3.spawn)("python3", args, {
          cwd,
          env: process.env
        });
        let stderr = "";
        child.stderr.setEncoding("utf-8");
        child.stderr.on("data", (chunk) => {
          stderr += chunk;
        });
        child.on("error", (err) => {
          res.statusCode = 500;
          res.end("\u542F\u52A8\u811A\u672C\u5931\u8D25: " + (err.message || String(err)));
        });
        child.on("close", (code) => {
          if (code === 0) {
            try {
              const indexPath = import_node_path4.default.join(outDir, "index.html");
              if (!import_node_fs4.default.existsSync(indexPath)) {
                res.statusCode = 500;
                res.end(JSON.stringify({ error: "bundle \u751F\u6210\u6210\u529F\u4F46\u7F3A\u5C11 index.html" }));
                return;
              }
              sldMeshBundles.set(token, { dir: outDir, createdAt: Date.now() });
              res.end(
                JSON.stringify({
                  success: true,
                  url: `${SldMeshBundleApiUrlPrefix}/${token}/index.html`
                })
              );
            } catch (e) {
              res.statusCode = 500;
              res.end(JSON.stringify({ error: (e == null ? void 0 : e.message) || String(e) }));
            }
          } else {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: stderr || `\u811A\u672C\u9000\u51FA\u7801: ${code}` }));
          }
        });
      } catch (error) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: error.message || "sld-mesh-view \u8BF7\u6C42\u5931\u8D25" }));
      }
    }
  } catch (error) {
    res.statusCode = 400;
    res.end(error instanceof Error ? error.message : String(error));
  }
});
app.listen(3e3, "0.0.0.0", () => {
  console.log("Server is running on http://localhost:3000");
});
