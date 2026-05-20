class Platformer extends Phaser.Scene {
  constructor() {
    super("platformerScene");
  }

  init() {
    // variables and settings
    this.ACCELERATION = 400;
    this.DRAG = 500; // DRAG < ACCELERATION = icy slide
    this.physics.world.gravity.y = 1500;
    this.JUMP_VELOCITY = -600;
    this.PARTICLE_VELOCITY = 50;
    this.SCALE = 2.0;
    this.score = 0;
    this.isDead = false;
  }

  create() {
    // Create a new tilemap game object which uses 18x18 pixel tiles, and is
    // 45 tiles wide and 25 tiles tall.
    this.map = this.add.tilemap("platformer-level-1", 18, 18, 45, 25);

    // Add a tileset to the map
    // First parameter: name we gave the tileset in Tiled
    // Second parameter: key for the tilesheet (from this.load.image in Load.js)
    this.tileset = this.map.addTilesetImage(
      "kenny_tilemap_packed",
      "tilemap_tiles",
    );

    // Create a layer
    this.groundLayer = this.map.createLayer(
      "Ground-n-Platforms",
      this.tileset,
      0,
      0,
    );

    // Make it collidable
    this.groundLayer.setCollisionByProperty({
      collides: true,
    });

    // Add createFromObjects here:

    // Find coins in the "Objects" layer in Phaser
    // Look for them by finding objects with the name "coin"
    // Assign the coin texture from the tilemap_sheet sprite sheet
    this.coins = this.map.createFromObjects("Objects", {
      name: "coin",
      key: "tilemap_sheet",
      frame: 151,
    });
    //Add turn into Arcade Physics here:
    this.physics.world.enable(this.coins, Phaser.Physics.Arcade.STATIC_BODY);

    // Create a Phaser group out of the array this.coins
    // This will be used for collision detection below.
    this.coinGroup = this.add.group(this.coins);

    // EC3: Animate coins — frame 151 + 152 from tilemap_sheet
    this.anims.create({
        key: "coinSpin",
        frames: this.anims.generateFrameNumbers("tilemap_sheet", { start: 151, end: 152 }),
        frameRate: 4,
        repeat: -1
    });
    this.coins.forEach(c => c.anims.play("coinSpin"));

    //POWER UPs
    this.powerups = this.map.createFromObjects("Objects", {
        name: "powerup",
        key: "tilemap_sheet",
        frame: 145          // <- whichever tile you chose
    });
    this.physics.world.enable(this.powerups, Phaser.Physics.Arcade.STATIC_BODY);
    this.powerupGroup = this.add.group(this.powerups);

    // set up player avatar at spawn point
    const spawnObj = this.map.findObject("Objects", o => o.name === "spawn");
    this.spawnPoint = { x: spawnObj.x, y: spawnObj.y };

    my.sprite.player = this.physics.add.sprite(
        this.spawnPoint.x, this.spawnPoint.y,
        "platformer_characters", "tile_0000.png"
    );
    // 'my' is a global namespace
    my.sprite.player.setCollideWorldBounds(true);

    // Enable collision handling
    this.physics.add.collider(my.sprite.player, this.groundLayer);

    // EC2: coin-pop particle emitter
    my.vfx.coinPop = this.add.particles(0, 0, "kenny-particles", {
        frame: ["light_01.png", "light_02.png"],
        scale: { start: 0.08, end: 0 },
        speed: { min: 60, max: 160 },
        lifespan: 400,
        quantity: 8,
        tint: 0xffff00,
        emitting: false
    });

    // EC2: Coin pickup — emit particles + score
    this.physics.add.overlap(my.sprite.player, this.coinGroup, (player, coin) => {
      my.vfx.coinPop.emitParticleAt(coin.x, coin.y);
      coin.destroy();
      this.score += 10;
      my.text.score.setText("Score: " + this.score);
    });

    // HUD text — positioned each frame in update() to follow the camera viewport
    my.text.hud = this.add.text(0, 0, "Pick up snowman to power-up!", {
        fontSize: "10px",
        color: "#ffff00",
        backgroundColor: "#222266",
        padding: { x: 3, y: 2 },
        stroke: "#000000",
        strokeThickness: 1
    }).setDepth(1000).setOrigin(0, 0);

    // EC2: Score text — top-right corner, positioned each frame in update()
    my.text.score = this.add.text(0, 0, "Score: 0", {
        fontSize: "10px",
        color: "#ffffff",
        backgroundColor: "#222266",
        padding: { x: 3, y: 2 },
        stroke: "#000000",
        strokeThickness: 1
    }).setDepth(1000).setOrigin(1, 0);

    this.powerupTimer = null;

    // Powerup pickup — registered AFTER player exists
    this.physics.add.overlap(my.sprite.player, this.powerupGroup, (player, p) => {
        p.destroy();
        this.JUMP_VELOCITY = -900;             // stronger jump

        // (re)start 30s countdown
        let timeLeft = 30;
        my.text.hud.setText("Jumping higher: " + timeLeft);

        if (this.powerupTimer) this.powerupTimer.remove();
        this.powerupTimer = this.time.addEvent({
            delay: 1000,
            repeat: 29,
            callback: () => {
                timeLeft--;
                if (timeLeft > 0) {
                    my.text.hud.setText("Jumping higher: " + timeLeft);
                } else {
                    this.JUMP_VELOCITY = -600;   // revert to default
                    my.text.hud.setText("Pick up snowman to power-up!");
                    this.powerupTimer = null;
                }
            }
        });
    });

    // set up Phaser-provided cursor key input
    cursors = this.input.keyboard.createCursorKeys();

    this.rKey = this.input.keyboard.addKey("R");

    // debug key listener (assigned to D key)
    this.input.keyboard.on(
      "keydown-D",
      () => {
        this.physics.world.drawDebug = this.physics.world.drawDebug
          ? false
          : true;
        this.physics.world.debugGraphic.clear();
      },
      this,
    );

    // DO: Add movement vfx here
    // movement vfx

    // EC4: splash particles for water death
    my.vfx.splash = this.add.particles(0, 0, "kenny-particles", {
        frame: ["circle_05.png"],
        tint: 0x4488ff,
        scale: { start: 0.06, end: 0.2 },
        alpha: { start: 1, end: 0 },
        speed: { min: 30, max: 100 },
        lifespan: 600,
        quantity: 14,
        emitting: false
    });

    my.vfx.walking = this.add.particles(0, 0, "kenny-particles", {
      // this adds a particle emitter manager to the scene (using the "kenny-particles" multiatlas)
      frame: ["smoke_03.png", "smoke_09.png"],
      // TODO: Try: add random: true
      random: true,
      scale: { start: 0.03, end: 0.1 },
      // TODO: Try: maxAliveParticles: 8,
      maxAliveParticles: 8,
      lifespan: 350,
      // TODO: Try: gravityY: -400,
      gravityY: -400,
      alpha: { start: 1, end: 0.1 },
    });
    my.vfx.walking.stop();

    // DO: Add camera code here
    this.cameras.main.setBounds(
      0,
      0,
      this.map.widthInPixels,
      this.map.heightInPixels,
    );
    this.cameras.main.startFollow(my.sprite.player, true, 0.25, 0.25); // (target, [,roundPixels][,lerpX][,lerpY])
    this.cameras.main.setDeadzone(50, 50);
    this.cameras.main.setZoom(this.SCALE);
  }

  update() {
    // Pin HUD text to camera viewport (works correctly with zoom)
    const cam = this.cameras.main;
    my.text.hud.setPosition(cam.worldView.x + 4, cam.worldView.y + 4);
    my.text.score.setPosition(cam.worldView.x + cam.worldView.width - 4, cam.worldView.y + 4);

    // EC4: detect water tile under player
    if (!this.isDead) {
      const tile = this.groundLayer.getTileAtWorldXY(my.sprite.player.x, my.sprite.player.y);
      if (tile && tile.properties && tile.properties.water) {
        this.killPlayer();
        return;
      }
    }

    if (cursors.left.isDown) {
      my.sprite.player.setAccelerationX(-this.ACCELERATION);
      my.sprite.player.resetFlip();
      my.sprite.player.anims.play("walk", true);
      // DO: add particle following code here
      my.vfx.walking.startFollow(
        my.sprite.player,
        my.sprite.player.displayWidth / 2 - 10,
        my.sprite.player.displayHeight / 2 - 5,
        false,
      );

      my.vfx.walking.setParticleSpeed(this.PARTICLE_VELOCITY, 0);

      // Only play smoke effect if touching the ground

      if (my.sprite.player.body.blocked.down) {
        my.vfx.walking.start();
      }
    } else if (cursors.right.isDown) {
      my.sprite.player.setAccelerationX(this.ACCELERATION);
      my.sprite.player.setFlip(true, false);
      my.sprite.player.anims.play("walk", true);
      // TODO: add particle following code here
      my.vfx.walking.startFollow(
        my.sprite.player,
        my.sprite.player.displayWidth / 2 - 10,
        my.sprite.player.displayHeight / 2 - 5,
        false,
      );
      my.vfx.walking.setParticleSpeed(this.PARTICLE_VELOCITY, 0);

      if (my.sprite.player.body.blocked.down) {
        my.vfx.walking.start();
      }
    } else {
      // Set acceleration to 0 and have DRAG take over
      my.sprite.player.setAccelerationX(0);
      my.sprite.player.setDragX(this.DRAG);
      my.sprite.player.anims.play("idle");
      // TODO: have the vfx stop playing
      my.vfx.walking.stop();
    }

    // player jump
    // note that we need body.blocked rather than body.touching b/c the former applies to tilemap tiles and the latter to the "ground"
    if (!my.sprite.player.body.blocked.down) {
      my.sprite.player.anims.play("jump");
    }
    if (
      my.sprite.player.body.blocked.down &&
      Phaser.Input.Keyboard.JustDown(cursors.up)
    ) {
      my.sprite.player.body.setVelocityY(this.JUMP_VELOCITY);
    }

    if (Phaser.Input.Keyboard.JustDown(this.rKey)) {
      this.scene.restart();
    }
  }

  // EC4: water death + respawn at spawn point
  killPlayer() {
    this.isDead = true;
    my.vfx.splash.emitParticleAt(my.sprite.player.x, my.sprite.player.y);
    my.vfx.walking.stop();
    my.sprite.player.setVisible(false);
    my.sprite.player.body.setVelocity(0, 0);
    my.sprite.player.body.setAcceleration(0, 0);
    my.sprite.player.body.enable = false;

    this.time.delayedCall(800, () => {
      my.sprite.player.setPosition(this.spawnPoint.x, this.spawnPoint.y);
      my.sprite.player.body.enable = true;
      my.sprite.player.setVisible(true);
      this.isDead = false;
    });
  }
}
