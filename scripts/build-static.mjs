import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import nunjucks from "nunjucks";

const rootDir = process.cwd();
const distDir = join(rootDir, "dist");
const numberedPagePattern = /^\d+_/u;

const copyIfExists = (source, target) => {
  if (!existsSync(source)) {
    return;
  }

  cpSync(source, target, { recursive: true });
};

const rewriteHtmlPaths = (targetDir) => {
  const walk = (directoryPath) => {
    const entries = readdirSync(directoryPath, { withFileTypes: true });

    for (const entry of entries) {
      const entryPath = join(directoryPath, entry.name);

      if (entry.isDirectory()) {
        walk(entryPath);
        continue;
      }

      if (!entry.isFile() || !entry.name.endsWith(".html")) {
        continue;
      }

      const html = readFileSync(entryPath, "utf8");
      const rewrittenHtml = html
        .replaceAll('href="/pages/', 'href="/')
        .replaceAll('src="/pages/', 'src="/')
        .replaceAll('href="./pages/', 'href="./')
        .replaceAll('src="./pages/', 'src="./')
        .replaceAll('href="/assets/', 'href="/images/')
        .replaceAll('src="/assets/', 'src="/images/')
        .replaceAll("./src/", "./")
        .replaceAll("../src/", "../")
        .replaceAll("/src/", "/");

      writeFileSync(entryPath, rewrittenHtml, "utf8");
    }
  };

  if (!existsSync(targetDir) || !statSync(targetDir).isDirectory()) {
    return;
  }

  walk(targetDir);
};

const injectTailwindStylesheet = (targetDir) => {
  const linkTag =
    '<link rel="stylesheet" type="text/css" href="/css/tailwind.css">';
  const walk = (directoryPath) => {
    const entries = readdirSync(directoryPath, { withFileTypes: true });

    for (const entry of entries) {
      const entryPath = join(directoryPath, entry.name);
      if (entry.isDirectory()) {
        walk(entryPath);
        continue;
      }

      if (!entry.isFile() || !entry.name.endsWith(".html")) {
        continue;
      }
      if (numberedPagePattern.test(entry.name)) {
        continue;
      }

      const html = readFileSync(entryPath, "utf8");
      if (!html.includes("</head>") || html.includes("./css/tailwind.css")) {
        continue;
      }

      writeFileSync(
        entryPath,
        html.replace("</head>", `  ${linkTag}\n</head>`),
        "utf8",
      );
    }
  };

  walk(targetDir);
};

const runTailwindForDist = () => {
  const inputCss = join(rootDir, "src", "styles", "tailwind.css");
  const outputCss = join(distDir, "css", "tailwind.css");
  const cliEntry = join(
    rootDir,
    "node_modules",
    "@tailwindcss",
    "cli",
    "dist",
    "index.mjs",
  );

  if (!existsSync(inputCss) || !existsSync(cliEntry)) {
    return;
  }

  mkdirSync(join(distDir, "css"), { recursive: true });

  const result = spawnSync(
    process.execPath,
    [cliEntry, "-i", inputCss, "-o", outputCss],
    { cwd: rootDir, stdio: "inherit" },
  );

  if (result.status !== 0) {
    throw new Error("Tailwind CSS のビルドに失敗しました。");
  }
};

const renderPagesWithNunjucks = () => {
  const sourcePagesDir = join(rootDir, "src", "pages");
  if (!existsSync(sourcePagesDir) || !statSync(sourcePagesDir).isDirectory()) {
    return;
  }

  nunjucks.configure(join(rootDir, "src"), {
    autoescape: false,
    noCache: true,
  });

  const walk = (directoryPath) => {
    const entries = readdirSync(directoryPath, { withFileTypes: true });

    for (const entry of entries) {
      const entryPath = join(directoryPath, entry.name);
      if (entry.isDirectory()) {
        walk(entryPath);
        continue;
      }

      if (!entry.isFile() || !entry.name.endsWith(".html")) {
        continue;
      }

      const sourceHtml = readFileSync(entryPath, "utf8");
      const renderedHtml = nunjucks.renderString(sourceHtml);
      const relativePath = relative(sourcePagesDir, entryPath);
      const outputPath = join(distDir, relativePath);
      mkdirSync(dirname(outputPath), { recursive: true });
      writeFileSync(outputPath, renderedHtml, "utf8");
    }
  };

  walk(sourcePagesDir);
};

rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

const rootEntries = readdirSync(rootDir, { withFileTypes: true });

for (const entry of rootEntries) {
  if (!entry.isFile() || !entry.name.endsWith(".html")) {
    continue;
  }

  copyIfExists(join(rootDir, entry.name), join(distDir, entry.name));
}

renderPagesWithNunjucks();

const publicDir = join(rootDir, "public");
if (existsSync(publicDir)) {
  const publicEntries = readdirSync(publicDir, { withFileTypes: true });
  for (const entry of publicEntries) {
    copyIfExists(join(publicDir, entry.name), join(distDir, entry.name));
  }
}

runTailwindForDist();
injectTailwindStylesheet(distDir);

rewriteHtmlPaths(distDir);
