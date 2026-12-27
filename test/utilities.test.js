import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
	getAllValues,
	getBusinessType,
	getDeviceType,
	getStoreNumber,
	isConsumerApp,
	isOverlay,
	isPEP,
	isPIP,
	isPPIP,
	readCookie,
	readCookieKeyValue,
	stringAppendWithDelimiter
} from "../src/utilities";

const setUserAgent = ( ua ) => {
	Object.defineProperty( window.navigator, "userAgent", { value: ua, configurable: true } );
};

const setPath = ( path ) => window.history.pushState( {}, "", path );

describe( "utilities", () => {

	beforeEach( () => {
		global._aape = {};
		setPath( "/" );
	} );

	afterEach( () => {
		// jsdom has no cookie-clearing API; expire anything this suite set.
		[ "THD_LOCALIZER", "a", "b", "s_sess" ].forEach( ( n ) => {
			document.cookie = `${ n }=; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
		} );
		vi.restoreAllMocks();
	} );

	describe( "readCookie", () => {

		it( "returns an empty string when the cookie is absent", () => {
			expect( readCookie( "missing" ) ).toBe( "" );
		} );

		it( "reads back a simple value", () => {
			document.cookie = "a=hello";
			expect( readCookie( "a" ) ).toBe( "hello" );
		} );

		it( "decodes a URI-encoded value", () => {
			document.cookie = "a=" + encodeURIComponent( "x=1;y=2" );
			expect( readCookie( "a" ) ).toBe( "x=1;y=2" );
		} );

		it( "reads the right cookie when several are set", () => {
			document.cookie = "a=first";
			document.cookie = "b=second";
			expect( readCookie( "b" ) ).toBe( "second" );
		} );

	} );

	describe( "readCookieKeyValue", () => {

		it( "extracts a single key from a delimited cookie value", () => {
			document.cookie = "s_sess=" + encodeURIComponent( "s_pv_pName=homepage;other=value" );
			expect( readCookieKeyValue( "s_sess", "s_pv_pName", ";" ) ).toBe( "homepage" );
		} );

		it( "returns an empty string when the key isn't present", () => {
			document.cookie = "s_sess=" + encodeURIComponent( "foo=bar" );
			expect( readCookieKeyValue( "s_sess", "nope", ";" ) ).toBe( "" );
		} );

		it( "returns an empty string when the cookie itself is absent", () => {
			expect( readCookieKeyValue( "notset", "anything", ";" ) ).toBe( "" );
		} );

		it( "converts + to space when decoding a value", () => {
			document.cookie = "s_sess=" + encodeURIComponent( "k=a+b" );
			expect( readCookieKeyValue( "s_sess", "k", ";" ) ).toBe( "a b" );
		} );

	} );

	// These two are thin reads off the global _aape object that app.js populates
	// at runtime -- asserted against a seeded global rather than a real bootstrap.
	describe( "getDeviceType / getBusinessType", () => {

		it( "getDeviceType returns _aape.deviceType", () => {
			global._aape.deviceType = "desktop";
			expect( getDeviceType() ).toBe( "desktop" );
		} );

		it( "getBusinessType returns _aape.siteBusinessType", () => {
			global._aape.siteBusinessType = "b2b";
			expect( getBusinessType() ).toBe( "b2b" );
		} );

		it( "both return undefined before app.js has populated them", () => {
			expect( getDeviceType() ).toBeUndefined();
			expect( getBusinessType() ).toBeUndefined();
		} );

	} );

	describe( "getStoreNumber", () => {

		it( "returns an empty string with no THD_LOCALIZER cookie", () => {
			expect( getStoreNumber() ).toBe( "" );
		} );

		it( "extracts the store id from THD_LOCALIZER", () => {
			document.cookie = "THD_LOCALIZER=" + encodeURIComponent( JSON.stringify( { THD_LOCSTORE: "4126+abc" } ) );
			expect( getStoreNumber() ).toBe( "4126" );
		} );

		it( "returns an empty string when the cookie has no THD_LOCSTORE key", () => {
			document.cookie = "THD_LOCALIZER=" + encodeURIComponent( JSON.stringify( { other: "x" } ) );
			expect( getStoreNumber() ).toBe( "" );
		} );

	} );

	describe( "isConsumerApp", () => {

		it( "is true for a THDConsumer user agent", () => {
			setUserAgent( "Mozilla/5.0 THDConsumer/7.34.1.2" );
			expect( isConsumerApp() ).toBe( true );
		} );

		it( "is false for an ordinary browser user agent", () => {
			setUserAgent( "Mozilla/5.0 (Macintosh)" );
			expect( isConsumerApp() ).toBe( false );
		} );

		it( "matches case-insensitively", () => {
			setUserAgent( "Mozilla/5.0 thdconsumer/1.0" );
			expect( isConsumerApp() ).toBe( true );
		} );

	} );

	describe( "path predicates", () => {

		it( "isPEP is true only under /pep/", () => {
			setPath( "/pep/some-project" );
			expect( isPEP() ).toBe( true );
			setPath( "/other" );
			expect( isPEP() ).toBe( false );
		} );

		it( "isPIP is true only under /p/", () => {
			setPath( "/p/12345" );
			expect( isPIP() ).toBe( true );
			setPath( "/other" );
			expect( isPIP() ).toBe( false );
		} );

		it( "isPPIP is true only under /p/sets/", () => {
			setPath( "/p/sets/9876" );
			expect( isPPIP() ).toBe( true );
			setPath( "/p/9876" );
			expect( isPPIP() ).toBe( false );
		} );

		// Worth pinning: a product-set URL satisfies isPIP as well as isPPIP,
		// since /p/sets/ contains /p/. Callers that need to distinguish them
		// must check isPPIP first.
		it( "a /p/sets/ path satisfies both isPIP and isPPIP", () => {
			setPath( "/p/sets/9876" );
			expect( isPIP() ).toBe( true );
			expect( isPPIP() ).toBe( true );
		} );

	} );

	describe( "isOverlay", () => {

		it( "is false on an ordinary page", () => {
			setPath( "/" );
			expect( isOverlay() ).toBe( false );
		} );

		// window.location !== window.parent.location is false outside a real
		// iframe, so in jsdom's top-level context these paths resolve to false
		// even though they match by pathname. Documented rather than forced:
		// exercising the true branch needs a real nested browsing context.
		it( "is false for /mycart/overlay outside an iframe (top-level context)", () => {
			setPath( "/mycart/overlay" );
			expect( isOverlay() ).toBe( false );
		} );

		it( "is false for a /cart/ path outside an iframe", () => {
			setPath( "/cart/view" );
			expect( isOverlay() ).toBe( false );
		} );

	} );

	describe( "getAllValues", () => {

		it( "collects every scalar value from a nested object", () => {
			const out = getAllValues( { a: 1, b: { c: 2, d: { e: 3 } } } );
			expect( out ).toEqual( [ 1, 2, 3 ] );
		} );

		it( "collects only values whose key matches when matchKey is given", () => {
			const data = { product: [ { sku: "111", price: 9 }, { sku: "222", price: 8 } ] };
			expect( getAllValues( data, [], "sku" ) ).toEqual( [ "111", "222" ] );
		} );

		it( "returns an empty array for an empty object", () => {
			expect( getAllValues( {} ) ).toEqual( [] );
		} );

		it( "skips functions and undefined values", () => {
			const out = getAllValues( { a: 1, fn: () => {}, u: undefined } );
			expect( out ).toEqual( [ 1 ] );
		} );

		it( "returns an empty array when matchKey matches nothing", () => {
			expect( getAllValues( { a: 1, b: 2 }, [], "zzz" ) ).toEqual( [] );
		} );

	} );

	describe( "stringAppendWithDelimiter", () => {

		it( "returns toAppend as-is when original is empty", () => {
			expect( stringAppendWithDelimiter( "", "first" ) ).toBe( "first" );
		} );

		it( "joins with the default pipe delimiter", () => {
			expect( stringAppendWithDelimiter( "first", "second" ) ).toBe( "first | second" );
		} );

		it( "joins with a custom delimiter", () => {
			expect( stringAppendWithDelimiter( "first", "second", ">" ) ).toBe( "first > second" );
		} );

	} );

} );
