const path = require( 'path' );
const webpack = require( 'webpack' );
const { CleanWebpackPlugin } = require( 'clean-webpack-plugin' );
const ESLintPlugin = require( 'eslint-webpack-plugin' );
const TerserPlugin = require( 'terser-webpack-plugin' );
const CompressionPlugin = require( 'compression-webpack-plugin' );

module.exports = ( env ) => {

	return [ 
		{	name: 'localbuild',
			mode: 'development',
			devtool: 'source-map',
			entry: './src/app.js',
			target: 'web',
			output: {
				path: __dirname + '/builds_local/target/loc/current/',
				filename: 'target.js'
			},
			module: {
				rules: [ {
						test: /src\/.+\.js$/,
						exclude: /(at\.js)/,
						use: {
							loader: 'babel-loader'
						}
					},
					{
						test: /.+\.js$/,
						exclude: /node_modules/,
						loader: 'string-replace-loader',
						options: {
							multiple: [ {
								search: 'buildTimestamp-0000.00.00.00.00.00',
								replace: ( function () {
									let rightNow = new Date();
									return rightNow.toISOString();;
								} )(),
								flags: 'g'
							} ]
						}
					}
				]
			},
			plugins: [
				new CleanWebpackPlugin( {
					dry: false,
					verbose: true,
					dangerouslyAllowCleanPatternsOutsideProject: false,
					cleanOnceBeforeBuildPatterns: [ path.join( process.cwd(), 'builds_local/target/loc/current/' ) ]
				} ),
				new webpack.DefinePlugin( {
					CODE_VERSION: JSON.stringify( process.env.npm_package_version ),
					LOG_PREFIX: JSON.stringify( "TARGET LOG" )
				} ),
				new ESLintPlugin()
				// , new BundleAnalyzerPlugin()
			]
			// ,stats: {
			// 	errorDetails: true, // Enable detailed error information
			// }
			// optimization: {
			// 	splitChunks: {
			// 		name( module, chunks, cacheGroupKey ) {
			// 			const moduleFileName = module
			// 				.identifier()
			// 				.split( '/' )
			// 				.reduceRight( ( item ) => item );
			// 			const allChunksNames = chunks.map( ( item ) => item.name ).join( '~' );
			// 			return `${ cacheGroupKey }-${ allChunksNames }-${ moduleFileName }`;
			// 		},
			// 	}
			// }
		}, 
		{	name: 'localoptimized',
			mode: 'production',
			devtool: 'source-map',
			entry: './src/app.js',
			target: 'web',
			output: {
				path: __dirname + '/builds_local/',
				filename: 'target.js'
			},
			module: {
				rules: [ {
					test: /src\/.+\.js$/,
					exclude: /(at\.js)/,
					use: {
						loader: 'babel-loader'
					}
				},
				{
					test: /.+\.js$/,
					exclude: /node_modules/,
					loader: 'string-replace-loader',
					options: {
						multiple: [ {
							search: 'buildTimestamp-0000.00.00.00.00.00',
							replace: ( function() {
								let rightNow = new Date();
								return rightNow.toISOString();;
							} )(),
							flags: 'g'
						} ]
					}
				}
				]
			},
			devtool: "source-map",
			plugins: [
				new CleanWebpackPlugin( {
					dry: false,
					verbose: true,
					dangerouslyAllowCleanPatternsOutsideProject: false,
					cleanOnceBeforeBuildPatterns: [ path.join( process.cwd(), 'builds_local/' ) ]
				} ),
				new webpack.DefinePlugin( {
					CODE_VERSION: JSON.stringify( process.env.npm_package_version ),
					LOG_PREFIX: JSON.stringify( "TARGET LOG" )
				} ),
				new ESLintPlugin(),
				new CompressionPlugin( {
					filename: '[path][base].br',
					algorithm: 'brotliCompress',
					test: /\.js$/,
					threshold: 10240,
					minRatio: 0.8,
					deleteOriginalAssets: false,
				} ),
			],
			optimization: {
				minimizer: [
					new TerserPlugin( {
						terserOptions: {
							compress: {
								drop_console: true,
								warnings: true,
							},
							mangle: {
								reserved: [ 'alloy', '_aape' ]
							},
							output: {
								comments: false,
							},
						},
					} ),
				],
			}
			, stats: "verbose"
		}, 
		{	name: 'devbuild',
			mode: 'production',
			devtool: 'source-map',
			entry: './src/app.js',
			target: 'web',
			output: {
				path: __dirname + '/builds/dev/',
				filename: 'target.js'
			},
			module: {
				rules: [ {
						test: /src\/.+\.js$/,

						use: {
							loader: 'babel-loader'
						}
					},
					{
						test: /.+\.js$/,
						exclude: /node_modules/,
						loader: 'string-replace-loader',
						options: {
							multiple: [ {
								search: 'buildTimestamp-0000.00.00.00.00.00',
								replace: ( function () {
									let rightNow = new Date();
									return rightNow.toISOString();;
								} )(),
								flags: 'g'
							} ]
						}
					}
				]
			},
        	devtool: "source-map",
			plugins: [
				new CleanWebpackPlugin( {
					dry: false,
					verbose: true,
					dangerouslyAllowCleanPatternsOutsideProject: false,
					cleanOnceBeforeBuildPatterns: [ path.join( process.cwd(), 'builds/dev/*' ) ]
				} ),
				new webpack.DefinePlugin( {
					CODE_VERSION: JSON.stringify( process.env.RELEASE_VERSION || process.env.npm_package_version ),
					LOG_PREFIX: JSON.stringify( "TARGET LOG" )
				} ),
				new ESLintPlugin()
			],
			optimization: {
				minimizer: [
					new TerserPlugin( {
						terserOptions: {
							compress: {
								drop_console: true,
								warnings: false,
							},
							mangle: {
								reserved: [ 'alloy', '_aape' ]
							},
							output: {
								comments: false,
							},
						},
					} ),
				],
			}
		},
		{	name: 'stagebuild',
			mode: 'production',
			devtool: 'source-map',
			entry: './src/app.js',
			target: 'web',
			output: {
				path: __dirname + '/builds/stage/',
				filename: 'target.js'
			},
			module: {
				rules: [ {
					test: /src\/.+\.js$/,
					use: {
						loader: 'babel-loader'
					}
				},
				{
					test: /.+\.js$/,
					exclude: /node_modules/,
					loader: 'string-replace-loader',
					options: {
						multiple: [ {
							search: 'buildTimestamp-0000.00.00.00.00.00',
							replace: ( function() {
								let rightNow = new Date();
								return rightNow.toISOString();;
							} )(),
							flags: 'g'
						} ]
					}
				}
				]
			},
			devtool: "source-map",
			plugins: [
				new CleanWebpackPlugin( {
					dry: false,
					verbose: true,
					dangerouslyAllowCleanPatternsOutsideProject: false,
					cleanOnceBeforeBuildPatterns: [ path.join( process.cwd(), 'builds/stage/*' ) ]
				} ),
				new webpack.DefinePlugin( {
					CODE_VERSION: JSON.stringify( process.env.RELEASE_VERSION || process.env.npm_package_version ),
					LOG_PREFIX: JSON.stringify( "TARGET LOG" )
				} ),
				new ESLintPlugin()
			],
			optimization: {
				minimizer: [
					new TerserPlugin( {
						terserOptions: {
							compress: {
								drop_console: true,
								warnings: false,
							},
							mangle: {
								reserved: [ 'alloy', '_aape' ]
							},
							output: {
								comments: false,
							},
						},
					} ),
				],
			}
		},
		{
			name: 'betabuild',
			mode: 'production',
			devtool: 'source-map',
			entry: './src/app.js',
			target: 'web',
			output: {
				path: __dirname + '/builds/beta/',
				filename: 'target.js'
			},
			module: {
				rules: [ {
					test: /src\/.+\.js$/,
					use: {
						loader: 'babel-loader'
					}
				},
				{
					test: /.+\.js$/,
					exclude: /node_modules/,
					loader: 'string-replace-loader',
					options: {
						multiple: [ {
							search: 'buildTimestamp-0000.00.00.00.00.00',
							replace: ( function() {
								let rightNow = new Date();
								return rightNow.toISOString();;
							} )(),
							flags: 'g'
						} ]
					}
				}
				]
			},
			devtool: "source-map",
			plugins: [
				new CleanWebpackPlugin( {
					dry: false,
					verbose: true,
					dangerouslyAllowCleanPatternsOutsideProject: false,
					cleanOnceBeforeBuildPatterns: [ path.join( process.cwd(), 'builds/beta/*' ) ]
				} ),
				new webpack.DefinePlugin( {
					CODE_VERSION: JSON.stringify( process.env.RELEASE_VERSION || process.env.npm_package_version ),
					LOG_PREFIX: JSON.stringify( "TARGET LOG" )
				} ),
				new ESLintPlugin()
			],
			optimization: {
				minimizer: [
					new TerserPlugin( {
						terserOptions: {
							compress: {
								drop_console: true,
								warnings: false,
							},
							mangle: {
								reserved: [ 'alloy', '_aape' ]
							},
							output: {
								comments: false,
							},
						},
					} ),
				],
			}
		},
		{	name: 'prodbuild',
			mode: 'production',
			devtool: 'source-map',
			entry: './src/app.js',
			target: 'web',
			output: {
				path: __dirname + '/builds/prod/',
				filename: 'target.js'
			},
			module: {
				rules: [ {
						test: /src\/.+\.js$/,

						use: {
							loader: 'babel-loader'
						}
					},
					{
						test: /.+\.js$/,
						exclude: /node_modules/,
						loader: 'string-replace-loader',
						options: {
							multiple: [{
								search: 'buildTimestamp-0000.00.00.00.00.00',
								replace: ( function () {
									let rightNow = new Date();
									return rightNow.toISOString();;
								} )(),
								flags: 'g'
							} ]
						}
					}
				]
			},
        devtool: "source-map",
			plugins: [
				new CleanWebpackPlugin( {
					dry: false,
					verbose: true,
					dangerouslyAllowCleanPatternsOutsideProject: false,
					cleanOnceBeforeBuildPatterns: [ path.join( process.cwd(), 'builds/prod/*' ) ]
				} ),
				new webpack.DefinePlugin( {
					CODE_VERSION: JSON.stringify( process.env.RELEASE_VERSION || process.env.npm_package_version ),
					LOG_PREFIX: JSON.stringify( "TARGET LOG" )
				} ),
				new ESLintPlugin()
			],
			optimization: {
				minimizer: [
					new TerserPlugin( {
						terserOptions: {
							compress: {
								drop_console: true,
								warnings: false,
							},
							mangle: {
								reserved: [ 'alloy', '_aape' ]
							},
							output: {
								comments: false,
							},
						},
					} ),
				],
			}
		}

	]

};