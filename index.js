$(function() {

    $('body').css('background-color', '#000');

    // Flutter integration variables
    var poolId = null;
    var sessionId = null;
    var authToken = null;
    var gameStartTime = null;
    var gameTimerDuration = 15; // Default timer duration in seconds
    var apiServerUrl = 'https://api.metaninza.net'; // Default API server URL

    // Session and submission state tracking
    var sessionReady = false; // Track if session parameters are ready
    var scoreSubmitting = false; // Track if score is being submitted
    var scoreSubmissionComplete = false; // Track if score submission is complete
    var gameOverMessage = 'GAME OVER'; // Message to display on game over screen

    var FPS = 60;

    var T = TT = 0;

    var canvas = $('<canvas>');

    var c = canvas[0].getContext('2d');

    var W = _W = 360;

    var H = _H = 720;

    var score = 0;

    var dim = {
        w: $(window).width(),
        h: $(window).height()
    };

    $(canvas).attr({
        'width': W,
        'height': H
    });

    _H = dim.h;

    _W = dim.h * W / H;

    if (W / H > dim.w / dim.h) {

        _W = dim.w;

        _H = dim.w * H / W;

    };

    $(canvas).css({
        'position': 'absolute',
        'top': (dim.h - _H) / 2,
        'left': (dim.w - _W) / 2,
        'width': _W,
        'height': _H
    });

    $('body').append(canvas);

    var camY = 0;

    var died = false;

    var gameStarted = false;

    var gameTimer = gameTimerDuration; // Current timer value
    var gameTimerStartTime = undefined; // When the timer started (timestamp)

    var dCircle = function(coords, radius, color) {

        c.beginPath();

        c.fillStyle = color;

        c.arc(coords.x, coords.y, radius, 0, 2 * Math.PI);

        c.fill();

    };

    var coord = function(dx, dy) {

        return {
            x: dx,
            y: H + camY - dy
        };

    };

    var col = ['#F39', '#3FF', '#FF3', '#A0F'];

    var gCol = function(index) {

        var n = index;

        return col[n % 4];

    };

    var rRange = function(x1, x2) {

        return x1 + Math.random() * (x2 - x1);

    };

    var choose = function() {

        return arguments[Math.floor(arguments.length * Math.random())];

    };

    var rCol = function() {

        return col[Math.floor(4 * Math.random())];

    };

    var repeat = function(func, rep) {

        for (var _rep = 0; _rep < rep; _rep++) {

            func();

        };

    };

    var getDots = function(xy1, xy2) {

        return {

            d: Math.sqrt(Math.pow(xy1.x - xy2.x, 2) + Math.pow(xy1.y - xy2.y, 2)),

            a: Math.atan2(xy1.y - xy2.y, xy2.x - xy1.x)

        };

    };

    var die = function() {

        died = true;

        repeat(function() {
            newParticle(p.x, p.y + 5);
        }, 14);

        TT = 1;

        // Reset score submission state
        scoreSubmitting = false;
        scoreSubmissionComplete = false;
        
        // Update game over message
        if (poolId && sessionId && authToken) {
            gameOverMessage = 'Submitting score...';
        } else {
            gameOverMessage = 'GAME OVER';
        }
        
        // Submit score to Flutter backend
        submitScoreToFlutter();

    };

    // Detect if running inside a Flutter / embedded environment
    var isFlutterEnv = function() {
        return (window.parent && window.parent !== window) || window.flutter_inappwebview;
    };

    // Reset game state back to the homescreen
    var resetGame = function() {
        score = 0;
        T = 0;
        TT = 0;
        camY = 0;
        cspd = 1;
        died = false;
        gameStarted = false;
        gameTimer = gameTimerDuration; // Reset timer to configured duration
        gameTimerStartTime = undefined;
        p.y = H * 1 / 4;
        p.acc = 0;
        p.spd = 0;
        objects = [];
        obstacles.n = 0;
    };

    var colIndex = Math.floor(4 * Math.random());

    var p = {
        x: W / 2,
        y: H / 4,
        r: 10,
        c: gCol(colIndex),
        spd: 0,
        spdMax: 6,
        acc: 0
    };

    var objects = [];

    var newObject = function(x, y, r, c) {

        var o = {
            x: x,
            y: y,
            r: r,
            c: c,
            t: 0,
            destroyed: false
        };

        o.move = function() {};

        o.draw = function() {

            dCircle(coord(o.x, o.y), o.r, o.c);

        };

        o.destroy = function() {

            o.destroyed = true;

        };

        o.update = function() {

            o.move();

            o.draw();

            if (o.y + 100 < camY) {

                o.destroy();

            };

            o.t++;

        };

        objects.push(o);

        return o;

    };

    var modAng = function(x) {

        var y = x;

        while (y < 0) {

            y += Math.PI * 2;

        };

        return y % (Math.PI * 2);

    };

    var obstacles = {
        n: 0,
        sep: 350
    };

    var cspd = 1;

    var new8 = function(y, ang, dir, col) {

        var o8 = newObject(W / 2, 100 + obstacles.sep * y, 10, gCol(col));

        o8.cx = o8.x;

        o8.cy = o8.y;

        o8.rad8 = 80;

        o8.d = dir;

        o8.a = ang;

        o8.move = function() {

            with(o8) {

                x = cx + 1.5 * rad8 * Math.cos(a);

                y = cy + 0.7 * rad8 * Math.sin(2 * a);

                a += d * 0.02;

            };

            if (!died && p.c != o8.c && getDots(coord(p.x, p.y), coord(o8.x, o8.y)).d < p.r + o8.r) {

                die();

            };

        };

    };

    var newW8 = function(y) {

        var ddir = choose(-1, 1);

        for (var i = 0; i < Math.PI * 2; i += Math.PI * 2 / 20) {

            new8(y, i, ddir, Math.floor(8 * (i / (Math.PI * 2))));

        };

    };

    var newC1 = function(y, rad, ospd, dir) {

        var c1 = newObject(W / 2, 100 + obstacles.sep * y, rad, Math.floor(4 * Math.random()));

        c1.angle = Math.PI * 2 * Math.floor(4 * Math.random());

        c1.spd = dir * cspd * ospd;

        c1.w = c1.r * 15 / 100;

        c1.draw = function() {

            var co = coord(c1.x, c1.y);

            c.lineWidth = c1.w;

            for (var j = 0; j < 4; j++) {

                c.beginPath();

                c.strokeStyle = gCol(j + c1.c);

                var a = modAng(c1.angle + Math.PI / 2 * j);

                var a2 = modAng(a + Math.PI / 2);

                if (gCol(j + c1.c) != p.c && !died) {

                    var dots = getDots(co, coord(p.x, p.y));

                    if (dots.d + p.r > c1.r - c1.w / 2 && dots.d - p.r < c1.r + c1.w / 2) {

                        var pa = modAng(-dots.a);

                        if (pa > a && pa < a2) {

                            die();

                        };

                    };

                };

                c.arc(co.x, co.y, c1.r, a, a2);

                c.stroke();

            };

            c1.angle += c1.spd * Math.PI / 180;

        };

    };

    var newParticle = function(x, y) {

        var part = newObject(x, y, 5, rCol());

        part.g = 0.6;

        part.hspd = rRange(-10, 10);

        part.vspd = rRange(10, 20);

        part.move = function() {

            with(part) {

                vspd -= g;

                x += hspd;

                y += vspd;

                if (x < 0 || x > W) {

                    hspd *= -1;

                };

                if (y < camY) {

                    destroy();

                };

            };

        };

    };

    var newSwitch = function(n) {

        var sw = newObject(W / 2, 100 + obstacles.sep * n + obstacles.sep / 2, 15, '#FFF');

        sw.move = function() {

            if (getDots({
                    x: sw.x,
                    y: sw.y
                }, {
                    x: p.x,
                    y: p.y
                }).d < p.r + sw.r) {

                p.c = gCol(++colIndex);

                sw.destroy();

            };

        };

        sw.draw = function() {

            var co = coord(sw.x, sw.y);

            for (var i = 0; i < 4; i++) {

                var a = i * Math.PI / 2;

                c.fillStyle = col[i];

                c.beginPath();

                c.lineTo(co.x, co.y);

                c.arc(co.x, co.y, sw.r, a, a + Math.PI / 2);

                c.lineTo(co.x, co.y);

                c.fill();

            };

        };

    };

    var newStar = function(n) {

        var st = newObject(W / 2, 100 + obstacles.sep * n, 15, '#DDD');

        st.score = choose(1, 1, 1, 1, 1, 1, 10);

        st.a = 0;

        st.rs = st.r;

        st.move = function() {

            if (getDots({
                    x: p.x,
                    y: p.y
                }, {
                    x: st.x,
                    y: st.y
                }).d < st.r) {

                score += st.score;

                st.destroy();

            };

            st.r = st.rs + 1.2 * Math.sin((st.a++) / 180 * Math.PI * 4);

        };

        st.draw = function() {

            dStar(st.x, st.y, st.r, 0, st.c, 1, st.score == 1);

        };

    };

    var dStar = function(x, y, r1, ang, col, alpha, outline) {

        var co = coord(x, y);

        c.fillStyle = col;

        c.strokeStyle = col;

        c.lineWidth = 2;

        c.globalAlpha = alpha;

        c.beginPath();

        for (var j = 0; j <= 5; j++) {

            var a1 = j * Math.PI * 2 / 5 - Math.PI / 2 - ang;

            var a2 = a1 + Math.PI / 5;

            var r2 = r1 * 0.5;

            c.lineTo(co.x + r1 * Math.cos(a1), co.y + r1 * Math.sin(a1));

            c.lineTo(co.x + r2 * Math.cos(a2), co.y + r2 * Math.sin(a2));

        };

        if (outline) {

            c.fill();

        } else {

            c.stroke();

        };

        c.globalAlpha = 1;

    };

    p.yy = p.y;

    var clicked = false;

    var handleClick = function() {
        clicked = true;
    };

    $(canvas).on('click touchstart', function(e) {
        e.preventDefault();
        handleClick();
    });

    // Prevent default touch behaviors
    $(canvas).on('touchmove touchend', function(e) {
        e.preventDefault();
    });

    // Handle window resize
    var resizeHandler = function() {
        dim.w = $(window).width();
        dim.h = $(window).height();
        
        _H = dim.h;
        _W = dim.h * W / H;
        
        if (W / H > dim.w / dim.h) {
            _W = dim.w;
            _H = dim.w * H / W;
        }
        
        $(canvas).css({
            'position': 'absolute',
            'top': (dim.h - _H) / 2,
            'left': (dim.w - _W) / 2,
            'width': _W,
            'height': _H
        });
    };

    $(window).on('resize orientationchange', resizeHandler);

    // Get URL parameters for Flutter integration (fallback method)
    function getUrlParameter(name) {
        name = name.replace(/[\[]/, '\\[').replace(/[\]]/, '\\]');
        var regex = new RegExp('[\\?&]' + name + '=([^&#]*)');
        var results = regex.exec(location.search);
        return results === null ? '' : decodeURIComponent(results[1].replace(/\+/g, ' '));
    }

    // Initialize Flutter parameters - priority: window.__GAME_SESSION__ > URL params > postMessage
    function initFlutterParams() {
        console.log('initFlutterParams called');
        console.log('window.__GAME_SESSION__ exists:', !!window.__GAME_SESSION__);
        if (window.__GAME_SESSION__) {
            console.log('window.__GAME_SESSION__ content:', window.__GAME_SESSION__);
        }
        
        // Request Flutter for parameters if not available
        if (!window.__GAME_SESSION__ && !sessionId && !authToken) {
            console.log('Requesting Flutter for session parameters...');
            // Try to request via postMessage
            if (window.parent && window.parent !== window) {
                window.parent.postMessage({ type: 'requestSessionParams' }, '*');
            } else if (window.flutter_inappwebview) {
                window.flutter_inappwebview.callHandler('requestSessionParams');
            }
        }
        
        // First, try to get from window.__GAME_SESSION__ (Flutter InAppWebView injection)
        if (window.__GAME_SESSION__) {
            sessionId = window.__GAME_SESSION__.sessionId || window.__GAME_SESSION__.session_id;
            authToken = window.__GAME_SESSION__.token || window.__GAME_SESSION__.authToken || window.__GAME_SESSION__.auth_token;
            
            console.log('Extracted from __GAME_SESSION__:', {
                sessionId: sessionId,
                authToken: authToken ? '***' : null
            });
            
            // Check if session has expired
            if (window.__GAME_SESSION__.expiresAt && Date.now() > window.__GAME_SESSION__.expiresAt) {
                console.warn('Game session has expired');
                sessionId = null;
                authToken = null;
            }
            
            // poolId might be in the session object or URL
            if (window.__GAME_SESSION__.poolId || window.__GAME_SESSION__.pool_id) {
                poolId = window.__GAME_SESSION__.poolId || window.__GAME_SESSION__.pool_id;
            } else {
                poolId = getUrlParameter('poolId');
            }
            
            // Get timer duration from Flutter (in seconds)
            if (window.__GAME_SESSION__.timerDuration !== undefined) {
                gameTimerDuration = parseInt(window.__GAME_SESSION__.timerDuration) || 15;
            } else if (window.__GAME_SESSION__.timer !== undefined) {
                gameTimerDuration = parseInt(window.__GAME_SESSION__.timer) || 15;
            }
            
            // Get API server URL from Flutter
            if (window.__GAME_SESSION__.apiServerUrl) {
                apiServerUrl = window.__GAME_SESSION__.apiServerUrl;
            } else if (window.__GAME_SESSION__.apiServer) {
                apiServerUrl = window.__GAME_SESSION__.apiServer;
            }
        } else {
            // Fallback to URL parameters
            poolId = getUrlParameter('poolId');
            sessionId = getUrlParameter('sessionId');
            authToken = getUrlParameter('authToken');
            
            // Get timer from URL parameter if available
            var urlTimer = getUrlParameter('timer');
            if (urlTimer) {
                gameTimerDuration = parseInt(urlTimer) || 15;
            }
            
            // Get API server URL from URL parameter if available
            var urlApiServer = getUrlParameter('apiServerUrl') || getUrlParameter('apiServer');
            if (urlApiServer) {
                apiServerUrl = urlApiServer;
            }
        }
        
        // Also listen for postMessage if embedded (additional fallback)
        if (window.parent && window.parent !== window) {
            window.addEventListener('message', function(event) {
                if (event.data && event.data.type === 'flutterParams') {
                    poolId = event.data.poolId || poolId;
                    sessionId = event.data.sessionId || sessionId;
                    authToken = event.data.authToken || authToken;
                    if (event.data.timerDuration) {
                        gameTimerDuration = parseInt(event.data.timerDuration) || 15;
                    }
                    if (event.data.apiServerUrl || event.data.apiServer) {
                        apiServerUrl = event.data.apiServerUrl || event.data.apiServer;
                    }
                }
            });
        }
        
        // Debug mode: Allow setting session via URL parameter for testing
        var debugMode = getUrlParameter('debug') === 'true';
        if (debugMode && !sessionId && !authToken) {
            // For testing: allow setting via URL parameters when debug=true
            poolId = getUrlParameter('poolId') || poolId || 'test-pool-123';
            sessionId = getUrlParameter('sessionId') || sessionId || 'test-session-456';
            authToken = getUrlParameter('authToken') || authToken || 'test-token-789';
            var debugApiServer = getUrlParameter('apiServerUrl') || getUrlParameter('apiServer');
            if (debugApiServer) {
                apiServerUrl = debugApiServer;
            }
            console.log('DEBUG MODE: Using test parameters');
        }
        
        // Update session ready flag
        if (sessionId && authToken) {
            sessionReady = true;
            console.log('Flutter session initialized successfully', {
                poolId: poolId,
                sessionId: sessionId,
                timerDuration: gameTimerDuration,
                apiServerUrl: apiServerUrl
            });
            
            // Update timer if game hasn't started yet
            if (!gameStarted) {
                gameTimer = gameTimerDuration;
            }
        } else {
            sessionReady = false;
            console.log('Flutter session parameters not found - waiting for session...');
            console.log('Available window properties:', Object.keys(window).filter(function(k) { return k.indexOf('GAME') !== -1 || k.indexOf('SESSION') !== -1 || k.indexOf('FLUTTER') !== -1; }));
        }
    }
    
    // Function to check session and update UI
    function checkSessionAndUpdateUI() {
        var wasReady = sessionReady;
        initFlutterParams();
        
        // If session just became ready, update UI
        if (sessionReady && !wasReady) {
            // Session is now ready, UI will update in render loop
            console.log('Session is now ready!');
        }
        
        // If session is not ready, keep checking periodically
        if (!sessionReady) {
            setTimeout(checkSessionAndUpdateUI, 500);
        }
    }
    
    // Expose initFlutterParams globally so Flutter can call it manually if needed
    window.initFlutterParams = initFlutterParams;

    // Send message to Flutter app (for API responses, errors, etc.)
    function sendMessageToFlutter(type, data) {
        var message = {
            type: type,
            data: data
        };
        
        if (window.parent && window.parent !== window) {
            // If in iframe, send message to parent
            window.parent.postMessage(message, '*');
        } else if (window.flutter_inappwebview) {
            // If using Flutter InAppWebView
            window.flutter_inappwebview.callHandler('onMessage', message);
        } else {
            console.log('Flutter message:', message);
        }
    }

    // Submit score to Flutter backend
    function submitScoreToFlutter() {
        // Check if required parameters are available
        if (!poolId || !sessionId || !authToken) {
            console.log('Flutter parameters not available. Score not submitted.');
            // Show back button if no session
            gameOverMessage = 'GAME OVER';
            scoreSubmitting = false;
            scoreSubmissionComplete = true;
            return;
        }
        
        // Mark that we're submitting
        scoreSubmitting = true;
        scoreSubmissionComplete = false;
        gameOverMessage = 'Submitting score...';
        
        // Calculate time taken in seconds
        // If timer reached 0, time is full timer duration
        // Otherwise, if game ended early, time is timerDuration - remaining timer
        var timeTaken = gameTimerDuration; // Default to full timer duration
        
        if (gameTimer !== undefined && gameTimer > 0 && gameTimerStartTime !== undefined) {
            // Game ended early (before timer), calculate time taken
            var elapsed = (Date.now() - gameTimerStartTime) / 1000;
            timeTaken = Math.ceil(elapsed);
        } else if (gameTimer !== undefined && gameTimer <= 0) {
            // Timer reached 0, full timer duration
            timeTaken = gameTimerDuration;
        }
        
        // Ensure time is at least 1 second and at most timer duration
        timeTaken = Math.max(1, Math.min(gameTimerDuration, timeTaken));
        
        // Use injected API server URL or default
        var baseUrl = apiServerUrl || 'https://api.metaninza.net';
        // Remove trailing slash if present
        baseUrl = baseUrl.replace(/\/$/, '');
        var url = baseUrl + '/api/v1/game-pools/' + poolId + '/sessions/' + sessionId + '/submit-score';
        var data = {
            score: score, // Your game's score variable
            time: timeTaken
        };
        
        // Make API request
        fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + authToken
            },
            body: JSON.stringify(data)
        })
        .then(async response => {
            // Try to parse response as JSON (works for both success and error)
            var responseData;
            try {
                responseData = await response.json();
            } catch (e) {
                // If JSON parsing fails, create error object
                responseData = {
                    error: 'Failed to parse response',
                    message: response.statusText || 'Unknown error',
                    status: response.status
                };
            }
            
            if (!response.ok) {
                // Error - send to Flutter
                console.error('Error submitting score:', responseData);
                sendMessageToFlutter('scoreSubmitError', {
                    status: response.status,
                    error: responseData
                });
                // Mark submission complete and show back button
                scoreSubmitting = false;
                scoreSubmissionComplete = true;
                gameOverMessage = 'GAME OVER';
                return;
            }
            
            // Success - send to Flutter
            console.log('Score submitted successfully:', responseData);
            sendMessageToFlutter('scoreSubmitSuccess', {
                status: response.status,
                data: responseData
            });
            
            // Mark submission complete
            scoreSubmitting = false;
            scoreSubmissionComplete = true;
            gameOverMessage = 'GAME OVER';
        })
        .catch(error => {
            // Network error
            console.error('Error submitting score:', error);
            var errorData = {
                error: 'Network error',
                message: error.message || 'Failed to submit score',
                status: 0
            };
            sendMessageToFlutter('scoreSubmitError', {
                status: 0,
                error: errorData
            });
            
            // Mark submission complete and show back button
            scoreSubmitting = false;
            scoreSubmissionComplete = true;
            gameOverMessage = 'GAME OVER';
        });
    }

    // Send message to Flutter app to close window
    function closeFlutterWindow() {
        if (window.parent && window.parent !== window) {
            // If in iframe, send message to parent
            window.parent.postMessage({ type: 'closeGame' }, '*');
        } else if (window.flutter_inappwebview) {
            // If using Flutter InAppWebView
            window.flutter_inappwebview.callHandler('closeGame');
        } else {
            // Fallback: try to close window
            window.close();
        }
    }

    // Initialize Flutter parameters on page load
    initFlutterParams();
    
    // Check for session after a short delay
    setTimeout(function() {
        checkSessionAndUpdateUI();
    }, 100);
    
    // Also check on window load event
    $(window).on('load', function() {
        checkSessionAndUpdateUI();
    });
    
    // Start periodic checking if session not ready
    if (!sessionReady) {
        setTimeout(checkSessionAndUpdateUI, 500);
    }
    
    // Re-check on visibility change
    document.addEventListener('visibilitychange', function() {
        if (!document.hidden) {
            checkSessionAndUpdateUI();
        }
    });
    
    // Also listen for focus events
    window.addEventListener('focus', function() {
        checkSessionAndUpdateUI();
    });
    
    // Listen for custom event that Flutter might dispatch
    window.addEventListener('gameSessionReady', function() {
        console.log('Game session ready event received, initializing...');
        checkSessionAndUpdateUI();
    });

    setInterval(function() {

        c.fillStyle = '#222';

        c.fillRect(0, 0, W, H);

        // Show score only when game has started
        if (gameStarted) {
            c.fillStyle = '#FFF';
            c.font = '30px Arial';
            c.textAlign = 'left';
            c.fillText(score, 10, 30);
            
            // Update timer if game is running
            if (!died && gameTimerStartTime !== undefined) {
                var elapsed = (Date.now() - gameTimerStartTime) / 1000; // Convert to seconds
                gameTimer = Math.max(0, gameTimerDuration - elapsed); // Timer duration minus elapsed time
                
                // Check if timer reached 0
                if (gameTimer <= 0) {
                    gameTimer = 0;
                    die();
                }
            }
            
            // Display timer
            var timerSeconds = Math.ceil(gameTimer);
            c.textAlign = 'right';
            c.fillText('Time: ' + timerSeconds, W - 10, 30);
        }

        // Show homescreen when game hasn't started
        if (!gameStarted) {
            c.font = '50px Arial';
            c.textAlign = 'center';
            c.fillStyle = '#FFF';
            c.fillText('COLOR', W / 2, coord(0, 250).y);
            c.fillText('SWITCH', W / 2, coord(0, 200).y);
            
            // Show loading message or play button based on session ready state
            if (!sessionReady) {
                // Show "Setting up your session..." message
                c.font = '20px Arial';
                c.fillText('Setting up your session...', W / 2, coord(0, 50).y);
            } else {
                // Draw play button only if session is ready
                var playButtonY = coord(0, 100).y;
                var playButtonX = W / 2;
                var playButtonRadius = 40;
                
                // Button circle
                c.fillStyle = '#FFF';
                c.beginPath();
                c.arc(playButtonX, playButtonY, playButtonRadius, 0, 2 * Math.PI);
                c.fill();
                
                // Play triangle
                c.fillStyle = '#000';
                c.beginPath();
                c.moveTo(playButtonX - 12, playButtonY - 15);
                c.lineTo(playButtonX - 12, playButtonY + 15);
                c.lineTo(playButtonX + 15, playButtonY);
                c.closePath();
                c.fill();
            }
        }

        // Only generate obstacles when game has started
        if (gameStarted) {
            while (obstacles.n < 2 + Math.floor(camY / obstacles.sep)) {

            obstacles.n += 1;

            switch (choose(0, 0, 0, 0, 1, 2, 2, 2)) {

                case 0:

                    newC1(obstacles.n, choose(100, 100, 70), 1, choose(-1, 1));

                    break;

                case 1:

                    newC1(obstacles.n, 100, 2 / 3, 1);

                    newC1(obstacles.n, 70, 1, -1);

                    break;

                case 2:

                    newW8(obstacles.n);

                    break;

            };

            newSwitch(obstacles.n);

            newStar(obstacles.n);

            cspd *= 1.04;

            };
        };

        if (!died) {
            if (gameStarted) {
                if (clicked) {

                    p.spd = p.spdMax;

                    if (p.acc == 0) {

                        p.spd *= 1.2;

                        p.acc = -0.3;

                    };

                };

                with(p) {

                    spd = Math.max(spd + acc, -spdMax);

                    y = Math.max(y + spd, yy);

                    if (y < camY) {

                        die();

                    };

                };
            } else if (clicked) {
                // Start the game on first click only if session is ready
                if (sessionReady) {
                    gameStarted = true;
                    gameTimer = gameTimerDuration; // Reset timer to configured duration
                    gameTimerStartTime = Date.now(); // Track when timer started
                }
            }
            
            // Always draw the player
            dCircle(coord(p.x, p.y), p.r, p.c);
        };

        for (var i in objects) {

            objects[i].update();

        };

        for (var i = objects.length - 1; i >= 0; i--) {

            if (objects[i].destroyed) {

                objects.splice(i, 1);

            };

        };

        camY = Math.max(camY, p.y - 250);

        T += TT;

        if (T > 70) {

            c.globalAlpha = 0.7;

            c.fillStyle = '#000';

            c.fillRect(0, 0, W, H);

            c.globalAlpha = 1;

            c.fillStyle = '#FFF';

            c.strokeStyle = '#FFF';

            c.lineWidth = 2;

            c.font = '50px Arial';

            c.textAlign = 'center';

            // Game Over text (use gameOverMessage variable)
            c.fillText(gameOverMessage, W / 2, H / 2 - 80);

            c.strokeText(gameOverMessage, W / 2, H / 2 - 80);

            // Score text
            c.font = '30px Arial';

            c.fillText('Score: ' + score, W / 2, H / 2 - 20);

            // Only show back button when submission is complete (or if no session)
            if (scoreSubmissionComplete || (!poolId || !sessionId || !authToken)) {
                // Back button
                var backButtonY = H / 2 + 60;
                var backButtonX = W / 2;
                var backButtonWidth = 140;
                var backButtonHeight = 55;

                // Draw back button with border
                c.fillStyle = '#FFF';
                c.fillRect(backButtonX - backButtonWidth / 2, backButtonY - backButtonHeight / 2, backButtonWidth, backButtonHeight);
                
                c.strokeStyle = '#000';
                c.lineWidth = 3;
                c.strokeRect(backButtonX - backButtonWidth / 2, backButtonY - backButtonHeight / 2, backButtonWidth, backButtonHeight);

                c.fillStyle = '#000';
                c.font = '28px Arial';
                c.textAlign = 'center';
                c.fillText('BACK', backButtonX, backButtonY + 10);

                if (clicked) {
                    // Close Flutter window when back button is clicked
                    closeFlutterWindow();
                };
            }

        };

        clicked = false;

    }, 1000 / FPS);

});