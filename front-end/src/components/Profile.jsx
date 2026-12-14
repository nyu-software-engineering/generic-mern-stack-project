import {Link} from "react-router-dom"
import "./Profile.css"

const postID = [1,2,3,4,5,6]
const Profile = ({user}) => {
    const fullName = `${user.name.first} ${user.name.last}`
    const pictureSrc = user.picture.large.startsWith("/")
    ? user.picture.large
    : user.picture.large
    
    return (
        <main className = "profile-page">

            <section className="profile-content">
                <div className ="profile-top">
                    <img
                      className="profile-picture"
                      src={pictureSrc}
                      alt={`${fullName}'s profile`}
                      />
                      <Link
                        to="/profile/settings"
                        className="profile-settings-link"
                        aria-label="Profile settings"
                        >    
                             ⚙
                        </Link>
                </div>
                <h1 className="profile-name">{fullName}</h1>
                <p className="profile-username"> @{user.login.username}</p>

                <section className="profile-hobbies">
                    <h2 className="profile-section-title">Hobbies</h2>
                    {user.hobbies && user.hobbies.length > 0 ?(
                        <ul className="profile-hobby-list">
                            {user.hobbies.map(hobby =>(
                                <li className="profile-hobby-item" key={hobby}>
                                    {hobby}
                                </li>
                            ))}
                        </ul>
                    ):(
                      <p className="profile-empty-hobbies">
                        No hobbies added yet. Please add the hobbies your intrested in on the settings page.
                    </p>   
                    )}
                </section>

                <Link 
                  to="/profile/settings"
                  className="profile-edit-button"
                  >
                    Edit Profile
                  </Link>
                  
                    <Link
                    to="/my-hobbies"
                    className="profile-activities-button"
                  >
                    My Activities
                  </Link>

                  <section className="profile-posts">
                    <h2 className="profile-posts-title">Posts</h2>
                    <div className="profile-post-grid">
                        {postID.map(id=> (
                            <img
                              key={id}
                              className="profile-post-image"
                              src={`https://picsum.photos/seed/hobbyhub-${id}/300/300`}
                              alt={`Mock post ${id}`}
                            />
                        ))}
                    </div>
                  </section>
            </section>

        </main>
    )
}

export default Profile