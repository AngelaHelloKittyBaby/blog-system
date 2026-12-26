package seed

import (
	"errors"
	"log"
	"strings"

	"blog/backend/internal/model"
	"blog/backend/pkg/password"

	"gorm.io/gorm"
)

const (
	devAdminUsername = "angela"
	devAdminPassword = "angela123"
	placeholderHash  = "placeholder"
)

// EnsureAdmin keeps the local demo account convenient while requiring explicit
// credentials before creating or repairing an admin account outside development.
func EnsureAdmin(db *gorm.DB, isDev bool, bootstrapUsername, bootstrapPassword string) {
	username, passwordValue := devAdminUsername, devAdminPassword
	if !isDev {
		username = strings.TrimSpace(bootstrapUsername)
		passwordValue = bootstrapPassword
		if username == "" || passwordValue == "" {
			var count int64
			if err := db.Model(&model.User{}).Where("role = ? AND password_hash <> ?", "admin", placeholderHash).Count(&count).Error; err != nil {
				log.Printf("admin check failed: %v", err)
				return
			}
			if count == 0 {
				log.Println("no usable admin exists; configure bootstrap admin credentials")
			}
			return
		}
		var seededAdmin model.User
		if err := db.Where("username = ? AND role = ?", devAdminUsername, "admin").First(&seededAdmin).Error; err == nil && seededAdmin.PasswordHash == placeholderHash {
			hash, hashErr := password.Hash(passwordValue)
			if hashErr != nil {
				log.Printf("admin password hashing failed: %v", hashErr)
				return
			}
			if err := db.Model(&seededAdmin).Updates(map[string]interface{}{"username": username, "password_hash": hash}).Error; err != nil {
				log.Printf("seeded admin bootstrap failed: %v", err)
			}
			return
		}
	}

	var admin model.User
	err := db.Where("username = ?", username).First(&admin).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		if !isDev && (username == "" || passwordValue == "") {
			return
		}
		createAdmin(db, username, passwordValue, isDev)
		return
	}
	if err != nil {
		log.Printf("admin lookup failed: %v", err)
		return
	}
	if admin.Role != "admin" {
		log.Printf("bootstrap username %q exists but is not an admin; leaving it unchanged", username)
		return
	}
	if admin.PasswordHash == "" || admin.PasswordHash == placeholderHash {
		if passwordValue == "" {
			log.Printf("admin %q has a placeholder password; configure bootstrap credentials", username)
			return
		}
		hash, err := password.Hash(passwordValue)
		if err != nil {
			log.Printf("admin password hashing failed: %v", err)
			return
		}
		if err := db.Model(&admin).Update("password_hash", hash).Error; err != nil {
			log.Printf("admin password update failed: %v", err)
			return
		}
	}
	if isDev {
		log.Printf("[dev] admin login username: %s password: %s", username, passwordValue)
	}
}

func createAdmin(db *gorm.DB, username, passwordValue string, logCredentials bool) {
	hash, err := password.Hash(passwordValue)
	if err != nil {
		log.Printf("admin password hashing failed: %v", err)
		return
	}
	u := model.User{
		Username:     username,
		PasswordHash: hash,
		Nickname:     username,
		Role:         "admin",
	}
	if err := db.Create(&u).Error; err != nil {
		log.Printf("admin creation failed: %v", err)
		return
	}
	log.Printf("created admin account: %s", username)
	if logCredentials {
		log.Printf("[dev] admin login username: %s password: %s", username, passwordValue)
	}
}
