
import gulp from 'gulp';
import path from 'path';
import ignore from 'gulp-ignore';
import less from 'gulp-less';
import typescript from 'gulp-typescript';
import inject from 'gulp-inject';
import mainBowerFiles from 'main-bower-files';
import browserSync from 'browser-sync';
import ngAnnotate from 'gulp-ng-annotate';
import { deleteAsync } from 'del';

var config = {
	'site' : './source',
	'assets' : './source/assets',
	'app' : './source/app/',	
	'injectFiles' : './source/index.html',
	'bowerComponents': './bower_components',

	'typescript' : {
		removeComments: false,
		target: 'ES5',
		noImplicitAny: false,
		skipLibCheck: true
	},
	'typings' : './typings'
}

function anyExtension(file) {
	return path.join(path.dirname(file), path.parse(file).name + '.*');
}

gulp.task('clean-app', function() {
	return deleteAsync([
		path.join(config.app, "**/*.css"),
		path.join(config.app, "**/*.map"),
		path.join(config.app, "**/*.js")
		])
});

gulp.task('clean-assets', function() {
	return deleteAsync([path.join(config.assets,"**/*")]);
})


gulp.task('copy-assets', gulp.series('clean-assets', function() {
	return gulp.src(mainBowerFiles(), 
		{ 'base': config.bowerComponents })
	.pipe(gulp.dest(config.assets));
}));

gulp.task('inject-files', function() {
	var assetsFiles = [
		path.join(config.assets, "angular/*"),
		path.join(config.assets, "bootstrap/dist/css/bootstrap.css"),
		path.join(config.assets, "**/*"),
	];

	var appFiles = [
		path.join(config.app, "common/**/*"),
		path.join(config.app, "modules/**/*"),
		path.join(config.app, "*"),
		path.join(config.site, "css/*")
	];

	var appStream = gulp.src(appFiles, { 'base' : config.site});
	var assetsStream = gulp.src(assetsFiles, { 'base' : config.site});

	return gulp.src(config.injectFiles)
	.pipe(inject(assetsStream, { name: 'assets', ignorePath: config.site.substring(2), relative:false}))
	.pipe(inject(appStream, { name: 'app', ignorePath: config.site.substring(2), relative:false}))
	.pipe(gulp.dest(config.site));
});

var tsProject = typescript.createProject(config.typescript);
function compileTs() {

	var typescriptFiles = [
		path.join(config.app, "**/*.ts"),
		path.join(config.typings, "**/*.ts")
		];

	return gulp.src(typescriptFiles)
	.pipe(tsProject())
	.pipe(ngAnnotate())
	.pipe(gulp.dest(config.app));
}
gulp.task('compile-ts', compileTs);

gulp.task('watch-ts', gulp.series('compile-ts', function(done) {
	var watcher = gulp.watch("**/*.ts", { cwd : config.app, delay: 50 }, compileTs);
	watcher.on('unlink', function (filePath) {
		deleteAsync(anyExtension(path.resolve(config.app, filePath)));
	});
	done();
}));

function compileLess() {
	return gulp.src(path.join(config.site, "**/*.less"), {base: config.site})
	.pipe(less())
	.pipe(gulp.dest(config.site));
}
gulp.task('compile-less', compileLess);

gulp.task('watch-less', gulp.series('compile-less', function(done) {
	var cssDir = path.join(config.site, "css");
	var watcher = gulp.watch("**/*.less", { cwd : cssDir, delay: 50 }, compileLess);
	watcher.on('unlink', function (filePath) {
		deleteAsync(anyExtension(path.resolve(cssDir, filePath)));
	});
	done();
}));

gulp.task('browser-sync', function (done) {
    browserSync.init({
        server: {
            baseDir: config.site
        },
        files: [
	        "**/*.js",
	        "**/*.css",
	        "**/*.html"
        ],
        watchOptions: {
            debounceDelay: 100,
            cwd: config.site
        },
        logFileChanges: false
    }, done);
});

gulp.task('watch-inject-files', gulp.series('inject-files', function (done) {
    var files = ["**/*.js", "**/*.css"];
    var watcher = gulp.watch(files, {cwd: config.site});
    var timeout;
    var runInjectFiles = gulp.series('inject-files');
    function scheduleInject(filePath) {
        if (timeout) {
            clearTimeout(timeout);
        }
        timeout = setTimeout(function () {
            timeout = undefined;
            runInjectFiles(function () {});
        }, 300);
    }
    watcher.on('add', scheduleInject);
    watcher.on('unlink', scheduleInject);
    done();
}));

gulp.task('live-edit',
    gulp.series(
        gulp.parallel('watch-ts', 'watch-less'),
        'watch-inject-files',
        'browser-sync'
    )
);
