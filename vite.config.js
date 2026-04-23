import { defineConfig } from "vite";
import { existsSync } from "node:fs";
import { basename, join } from "node:path";
import nunjucks from "nunjucks";
import tailwindcss from "@tailwindcss/vite";

const nunjucksEnv = nunjucks.configure(join(process.cwd(), "src"), {
  autoescape: false,
  noCache: true,
});
const numberedPagePattern = /^\d+_/u;
const encodePathSegments = (value) => value.split("/").map(encodeURIComponent).join("/");

const resolvePageHtmlPath = (routeName) => {
  const normalizedRoute = routeName.replace(/^\/+|\/+$/g, "");
  if (!normalizedRoute || normalizedRoute.includes("..")) {
    return null;
  }

  const routeLeaf = basename(normalizedRoute);
  const candidates = [
    `${normalizedRoute}.html`,
    join(normalizedRoute, "index.html"),
    join(normalizedRoute, `${routeLeaf}.html`),
  ];

  for (const candidate of candidates) {
    const htmlPath = join(process.cwd(), "src", "pages", candidate);
    if (existsSync(htmlPath)) {
      return candidate.replace(/\\/g, "/");
    }
  }

  return null;
};

export default defineConfig({
  server: {
    middlewareMode: false,
  },
  plugins: [
    tailwindcss(),
    {
      name: "inject-dev-tailwind",
      transformIndexHtml: {
        order: "post",
        handler(html, ctx) {
          const requestPath = ctx.path || "";
          const normalizedFile = (ctx.filename || "").replace(/\\/g, "/");
          const pageFileNameFromPath = requestPath.startsWith("/src/pages/")
            ? decodeURIComponent(requestPath).split("/").pop() || ""
            : normalizedFile.includes("/src/pages/")
              ? normalizedFile.split("/").pop() || ""
              : "";
          const isNumberedPage = numberedPagePattern.test(pageFileNameFromPath);
          const isAppHtml =
            requestPath.startsWith("/src/pages/") ||
            requestPath === "/index.html" ||
            requestPath === "/" ||
            normalizedFile.includes("/src/pages/") ||
            (normalizedFile.endsWith("/index.html") &&
              !normalizedFile.includes("/src/pages/"));

          if (!isAppHtml || !html.includes("</head>") || isNumberedPage) {
            return html;
          }

          if (html.includes("/src/styles/tailwind.css")) {
            return html;
          }

          return html.replace(
            "</head>",
            '  <link rel="stylesheet" href="/src/styles/tailwind.css">\n</head>',
          );
        },
      },
    },
    {
      name: "nunjucks-html-include",
      transformIndexHtml: {
        order: "pre",
        handler(html, context) {
          const requestPath = context.path || "";
          const isPageRequest = requestPath.startsWith("/src/pages/") || requestPath === "/index.html";

          if (!isPageRequest || !html.includes("{%")) {
            return html;
          }

          return nunjucksEnv.renderString(html);
        },
      },
      handleHotUpdate({ file, server }) {
        if (!file.includes("/src/components/")) {
          return;
        }

        server.ws.send({
          type: "full-reload",
        });

        return [];
      },
    },
    {
      name: "custom-mpa-routes",
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (!req.url) {
            next();
            return;
          }

          const [rawPathname] = req.url.split("?");
          const pathname = rawPathname || "/";

          const htmlRouteMatch = decodeURIComponent(pathname).match(/^\/(.+)\.html$/);
          if (htmlRouteMatch) {
            const routeName = htmlRouteMatch[1];
            const resolvedHtmlPath = resolvePageHtmlPath(routeName);
            if (resolvedHtmlPath) {
              req.url = `/src/pages/${encodePathSegments(resolvedHtmlPath)}`;
            }
            next();
            return;
          }

          const isRootPath = pathname === "/";
          const hasExtension = /\.[a-zA-Z0-9]+$/.test(pathname);
          const isViteInternalPath =
            pathname.startsWith("/src/") ||
            pathname.startsWith("/@") ||
            pathname.startsWith("/node_modules/") ||
            pathname.startsWith("/__vite");

          if (isRootPath || hasExtension || isViteInternalPath) {
            next();
            return;
          }

          const routeName = decodeURIComponent(pathname).replace(/^\/+|\/+$/g, "");
          if (!routeName || routeName.includes("..")) {
            next();
            return;
          }

          const resolvedHtmlPath = resolvePageHtmlPath(routeName);
          if (resolvedHtmlPath) {
            req.url = `/src/pages/${encodePathSegments(resolvedHtmlPath)}`;
          }

          next();
        });
      },
    },
  ],
});
