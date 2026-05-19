import { defineMiddleware } from "astro:middleware";

const GOOGLE_TAG_GATEWAY_HOST = "GTM-NM69KCDP.fps.goog";
const GOOGLE_TAG_GATEWAY_PREFIXES = ["/klg6"];

type CloudflareRequest = Request & {
	cf?: {
		country?: string;
		regionCode?: string;
	};
};

export const onRequest = defineMiddleware(async (context, next) => {
	const requestUrl = new URL(context.request.url);

	if (!isGoogleTagGatewayPath(requestUrl.pathname)) {
		return next();
	}

	const proxyUrl = new URL(context.request.url);
	proxyUrl.protocol = "https:";
	proxyUrl.hostname = GOOGLE_TAG_GATEWAY_HOST;
	proxyUrl.port = "";

	const headers = new Headers(context.request.headers);
	headers.set("Host", GOOGLE_TAG_GATEWAY_HOST);
	addVisitorGeoHeaders(headers, context.request as CloudflareRequest);

	return fetch(
		new Request(proxyUrl, {
			body: shouldForwardBody(context.request.method) ? context.request.body : null,
			headers,
			method: context.request.method,
			redirect: "manual",
		}),
	);
});

function isGoogleTagGatewayPath(pathname: string) {
	return GOOGLE_TAG_GATEWAY_PREFIXES.some(
		(prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
	);
}

function shouldForwardBody(method: string) {
	return method !== "GET" && method !== "HEAD";
}

function addVisitorGeoHeaders(headers: Headers, request: CloudflareRequest) {
	const country = request.cf?.country;
	const region = request.cf?.regionCode;

	if (country) {
		headers.set("X-Forwarded-Country", country);
	}

	if (region) {
		headers.set("X-Forwarded-Region", region);
	}

	if (country && region) {
		headers.set("X-Forwarded-CountryRegion", `${country}-${region}`);
	}
}
